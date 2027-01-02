import { TOOL_INFO, type Tile, type Tool } from '@/types/game';
import { elevatedAt, rampEntryLevel, type RoadAccess } from '@/games/isocity/elevated';

export type SamplePoint = { x: number; y: number; elevated?: boolean; deckHeight?: number; roadKey?: string };

function sampledDeck(tile: Tile, height?: number) {
  return height ? elevatedAt(tile, height) : tile.upperRoads?.at(-1) ?? tile.elevated;
}

/** 对旧单格匝道和现有单向缓坡取同款时，直接切到高架工具内对应的通行方式。 */
export function sampledRoadAccess(tile: Tile, height?: number): RoadAccess {
  const deck = sampledDeck(tile, height);
  if (!deck?.ramp || (deck.ramp === 'both' && !deck.oneWay)) return 'both';
  if (deck.baseLevel) return 'link';
  return rampEntryLevel(deck) === 0 ? 'entrance' : 'exit';
}

/** Match the construction tool, never a building's occupants, upgrade level or operating state. */
export function toolForTile(tile: Tile, elevated = !!tile.elevated, height?: number): Tool | null {
  const { building, terrainSpan, zone } = tile;
  const deck = sampledDeck(tile, height);
  if (elevated && deck) {
    if (deck.type === 'station') return deck.railGrade === 'high_speed' ? 'hsr_station_elevated' : 'rail_station_elevated';
    if (deck.type === 'rail') return deck.railGrade === 'high_speed' ? 'hsr_elevated' : 'rail_elevated';
    return `elevated_${deck.type}`;
  }
  if (terrainSpan) return `terrain_${terrainSpan}`;
  if (building.type === 'bridge') return building.bridgeTrackType ?? 'road';
  if (building.type === 'rail') return building.railGrade === 'high_speed' ? 'hsr' : 'rail';
  if (building.type === 'grass' && zone !== 'none') return `zone_${zone}`;
  if (building.type === 'grass' || building.type === 'water' || building.type === 'empty') return null;
  return Object.hasOwn(TOOL_INFO, building.type) ? building.type : null;
}
