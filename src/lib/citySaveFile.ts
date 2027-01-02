import { BUILDING_STATS } from '@/games/isocity/types/buildings';
import { validFencePaths } from '@/games/isocity/types/decorations';
import { isWall } from '@/games/isocity/districts';
import { migrateCitySave } from '@/lib/citySaveMigration';
import { withoutCitizenFeed } from '@/lib/citySaveSnapshot';
import { isRoadType } from '@/lib/roadTypes';
import { cityJsonParts } from '@/lib/saveWorkerManager';
import type { GameState } from '@/types/game';

const FORMAT = 'isocity';
const VERSION = 1;
// Bound both raw files and streamed output, including old JSON pasted as text.
const MAX_BYTES = 128 * 1024 * 1024;

export class CityFileError extends Error {
  constructor(public readonly code: 'size' | 'version' | 'browser' | 'invalid') {
    super(code);
  }
}

function fileName(cityName: string, now: Date) {
  const name = Array.from(cityName.replace(/[<>:"/\\|?*]/g, '_'))
    .filter(c => c.charCodeAt(0) >= 32).slice(0, 40).join('').trim().replace(/^\.+/, '');
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-');
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join('');
  return `${name || 'IsoCity'}_${date}_${time}.isocity`;
}

/** Keep the same grid snapshot as autosave, without the device's private feed. */
export async function createCitySaveFile(city: GameState, now = new Date()): Promise<File> {
  const snapshot = { ...withoutCitizenFeed(city), activePanel: 'none', notifications: [], advisorMessages: [] };
  const parts = await cityJsonParts(snapshot);
  const header = JSON.stringify({ format: FORMAT, version: VERSION, exportedAt: now });
  const json = new Blob([header.slice(0, -1), ',"state":', ...parts, '}']);
  if (json.size > MAX_BYTES) throw new CityFileError('size');

  // Older browsers can still exchange the same versioned file as plain UTF-8.
  const body = typeof CompressionStream === 'undefined'
    ? json
    : await new Response(json.stream().pipeThrough(new CompressionStream('gzip'))).blob();
  return new File([body], fileName(city.cityName, now), { type: 'application/octet-stream' });
}

async function readJson(source: Blob | string): Promise<unknown> {
  const file = typeof source === 'string' ? new Blob([source]) : source;
  if (file.size > MAX_BYTES) throw new CityFileError('size');
  const prefix = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (prefix[0] !== 0x1f || prefix[1] !== 0x8b) return JSON.parse(await file.text());
  if (typeof DecompressionStream === 'undefined') throw new CityFileError('browser');

  let bytes = 0;
  const stream = file.stream().pipeThrough(new DecompressionStream('gzip')).pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > MAX_BYTES) throw new CityFileError('size');
        controller.enqueue(chunk);
      },
    }),
  );
  return new Response(stream).json();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validRoadNet(net: unknown, size: number) {
  if (net == null) return true;
  if (!isRecord(net) || !isRecord(net.nodes) || !isRecord(net.edges)) return false;
  const { nodes, edges } = net;
  const onMap = (n: unknown) => typeof n === 'number' && n >= -1 && n <= size;
  // A curve may be fully on the map while its control point lies outside it.
  const control = (n: unknown) => typeof n === 'number' && Math.abs(n) <= size * 3;
  return Object.values(nodes).every(node => isRecord(node) && onMap(node.x) && onMap(node.y)) &&
    Object.values(edges).every(edge => isRecord(edge) && typeof edge.kind === 'string' &&
      isRoadType(edge.kind) && typeof edge.a === 'string' && Object.hasOwn(nodes, edge.a) &&
      typeof edge.b === 'string' && Object.hasOwn(nodes, edge.b) &&
      (edge.curve === 'line' || (edge.curve === 'quad' && control(edge.cx) && control(edge.cy))));
}

function inRange(value: unknown, min: number, max: number) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

function isCity(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  const { gridSize: size, grid, stats, budget, services, cities, roadNet } = value;
  if (typeof value.cityName !== 'string' || !value.cityName.trim() ||
      typeof size !== 'number' || !Number.isSafeInteger(size) || size < 1 ||
      (value.id != null && typeof value.id !== 'string') ||
      !isRecord(stats) || !isRecord(stats.demand) || !isRecord(budget) || !isRecord(services) ||
      ![stats.money, stats.population, stats.jobs, stats.happiness, stats.income, stats.expenses,
        stats.demand.residential, stats.demand.commercial, stats.demand.industrial].every(Number.isFinite) ||
      !Number.isSafeInteger(value.year) || !inRange(value.month, 1, 12) || !inRange(value.day, 1, 30) ||
      !Number.isFinite(value.taxRate) || !inRange(value.speed, 0, 3) ||
      !Array.isArray(value.history) || !value.history.every(isRecord)) return false;

  const square = (rows: unknown): rows is unknown[][] =>
    Array.isArray(rows) && rows.length === size && rows.every(row => Array.isArray(row) && row.length === size);
  const layers = ['police', 'fire', 'health', 'education', 'power', 'water'];
  if (!layers.every(key => square(services[key])) ||
      ![...layers, 'parks', 'transportation'].every(key => {
        const item = budget[key];
        return isRecord(item) && Number.isFinite(item.funding) && Number.isFinite(item.cost);
      })) return false;

  if (!square(grid) || !grid.every((row, y) => row.every((tile, x) => {
    if (!isRecord(tile) || tile.x !== x || tile.y !== y || typeof tile.zone !== 'string') return false;
    const b = tile.building;
    return isRecord(b) && typeof b.type === 'string' &&
      (b.type === 'park_medium' || Object.hasOwn(BUILDING_STATS, b.type)) &&
      b.freeLot === undefined &&
      (b.fencePaths === undefined || (isWall(b.type) && validFencePaths(b.fencePaths))) &&
      Number.isFinite(b.population) && Number.isFinite(b.jobs);
  }))) return false;

  // These collections were absent in early versions. Check them before the
  // migrator or the preview tries to walk their coordinates.
  if (cities != null && (!Array.isArray(cities) || !cities.every(city => {
    const b = city?.bounds;
    return typeof city?.name === 'string' && b && [b.minX, b.minY, b.maxX, b.maxY].every(n => inRange(n, 0, size - 1));
  }))) return false;
  return validRoadNet(roadNet, size) &&
    (value.adjacentCities == null || (Array.isArray(value.adjacentCities) && value.adjacentCities.every(isRecord))) &&
    (value.waterBodies == null || (Array.isArray(value.waterBodies) &&
      value.waterBodies.every(body => isRecord(body) && Array.isArray(body.tiles))));
}

/** Read-only preview. Creating a new save slot requires a separate confirmation. */
export async function readCitySaveFile(source: Blob | string): Promise<GameState> {
  try {
    let city = await readJson(source);
    if (isRecord(city) && 'format' in city) {
      if (city.format !== FORMAT) throw new CityFileError('invalid');
      if (city.version !== VERSION) throw new CityFileError('version');
      city = city.state;
    }
    if (!isCity(city)) throw new CityFileError('invalid');
    return migrateCitySave({
      ...withoutCitizenFeed(city), activePanel: 'none', citizenFeed: [],
      notifications: [], advisorMessages: [],
    });
  } catch (error) {
    if (error instanceof CityFileError) throw error;
    throw new CityFileError('invalid');
  }
}
