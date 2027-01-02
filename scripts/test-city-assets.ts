import assert from 'node:assert/strict';
import { closeSync, existsSync, openSync, readSync } from 'node:fs';
import { decompressFromEncodedURIComponent } from 'lz-string';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FenceThumb } from '@/components/game/FenceThumb';
import { calculateSpriteCoords, selectSpriteSource } from '@/components/game/buildingSprite';
import { getPedestrianDestinationType } from '@/components/game/gridFinders';
import { DECOR_BUILDING_TYPES, isFenceType } from '@/games/isocity/types/decorations';
import { LANDMARK_TOOL_TYPES } from '@/games/isocity/types/landmarks';
import { SPRITE_PACKS } from '@/lib/renderConfig';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { bulldozeTile, createInitialGameState, getBuildingSize, placeBuilding, requiresWaterAdjacency, simulateTick } from '@/lib/simulation';
import { BUILDING_STATS, TOOL_INFO } from '@/types/game';

// 小区入口等图集并非 2048×2048。发布包可能只有同名 WebP，按实际图集尺寸校验裁剪。
const sheetSizes = new Map<string, { width: number; height: number }>();
function webpDimensions(header: Buffer, src: string) {
  assert.equal(header.toString('ascii', 0, 4), 'RIFF', src);
  assert.equal(header.toString('ascii', 8, 12), 'WEBP', src);
  switch (header.toString('ascii', 12, 16)) {
    case 'VP8X':
      return { width: header.readUIntLE(24, 3) + 1, height: header.readUIntLE(27, 3) + 1 };
    case 'VP8L': {
      assert.equal(header[20], 0x2f, src);
      const packed = header.readUInt32LE(21);
      return { width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 };
    }
    case 'VP8 ':
      assert.equal(header.toString('hex', 23, 26), '9d012a', src);
      return { width: header.readUInt16LE(26) & 0x3fff, height: header.readUInt16LE(28) & 0x3fff };
    default:
      assert.fail(`未知的 WebP 图集格式 ${src}`);
  }
}

function getSheetSize(src: string) {
  const cached = sheetSizes.get(src);
  if (cached) return cached;

  const original = `public${src}`;
  const file = existsSync(original) ? original : original.replace(/\.png$/, '.webp');
  const header = Buffer.alloc(30);
  const fd = openSync(file, 'r');
  let bytes: number;
  try {
    bytes = readSync(fd, header);
  } finally {
    closeSync(fd);
  }
  if (file.endsWith('.webp')) {
    const size = webpDimensions(header.subarray(0, bytes), file);
    sheetSizes.set(src, size);
    return size;
  }
  assert.ok(bytes >= 24, src);
  assert.equal(header.toString('hex', 0, 8), '89504e470d0a1a0a', src);
  assert.equal(header.toString('ascii', 12, 16), 'IHDR', src);
  const size = { width: header.readUInt32BE(16), height: header.readUInt32BE(20) };
  sheetSizes.set(src, size);
  return size;
}

// Old v3 links encode the original 81 decorations and 24 landmarks by position.
const legacy = ['road_ramp', 'fountain_plaza', 'balustrade_stone', 'sky_residence_tower', 'waste_transfer_station'] as const;
const city = createInitialGameState(32);
legacy.forEach((type, x) => { city.grid[0][x].building.type = type; });
const packed = JSON.parse(decompressFromEncodedURIComponent(compressGameState(city)));
assert.deepEqual(legacy.map((_, x) => packed.g[0][x][1]), [98, 99, 179, 180, 203]);

const types = [...DECOR_BUILDING_TYPES, ...LANDMARK_TOOL_TYPES];
assert.equal(new Set(types).size, types.length);
const fenceIcons = types.filter(isFenceType).map(type => {
  const icon = renderToStaticMarkup(createElement(FenceThumb, { type }));
  assert.ok(icon.includes('/assets/fence-thumbs.webp'), type);
  return icon;
});
assert.equal(new Set(fenceIcons).size, fenceIcons.length, '每种围栏应有独立的缩略图');
assert.deepEqual(getSheetSize('/assets/fence-thumbs.webp'), { width: 512, height: 384 });
for (const row of city.grid) {
  for (const tile of row) tile.building.type = 'grass';
}
const region=createInitialGameState(176);
for(const row of region.grid) for(const t of row) t.building.type='grass';
const archive=city;
for (const [i, type] of types.entries()) {
  const { width, height } = getBuildingSize(type);
  // The atlas round-trip fixture deliberately packs one origin per cell.
  // Keep the placement sandbox independent and free of those marker cells.
  const city = region;
  assert.equal(TOOL_INFO[type].size, width, type);
  assert.ok(TOOL_INFO[type].cost > 0 && BUILDING_STATS[type], type);
  const x = 4, y = 4;
  city.grid[y][x - 1].building.type = 'grass';
  if (requiresWaterAdjacency(type)) {
    assert.equal(placeBuilding(city, x, y, type, null), city, type);
    city.grid[y][x - 1].building.type = 'water';
  }
  // 公交站牌必须紧邻机动车道：先验证不临路被拒，再临时铺一格路验证可落位
  if (type === 'bus_stop') {
    assert.equal(placeBuilding(city, x, y, type, null), city, type);
    city.grid[y][x - 1].building.type = 'road';
  }
  const placed = placeBuilding(city, x, y, type, null);
  const building = placed.grid[y][x].building;
  assert.equal(building.type, type);
  const lastX = x + width - 1, lastY = y + height - 1;
  if (width > 1) assert.equal(placed.grid[lastY][lastX].building.type, 'empty', type);
  assert.equal(bulldozeTile(placed, lastX, lastY).grid[y][x].building.type, 'grass', type);
  if (!isFenceType(type)) {
    for (const pack of SPRITE_PACKS) {
      const source = selectSpriteSource(type, { ...building, constructionProgress: 100 }, x, y, pack);
      assert.equal(source.variantType, 'extra', type);
      const sheet = getSheetSize(source.source);
      const rect = calculateSpriteCoords(type, source, sheet.width, sheet.height, pack);
      assert.ok(rect && rect.sx >= 0 && rect.sy >= 0 && rect.sw > 0 && rect.sh > 0 &&
        rect.sx + rect.sw <= sheet.width && rect.sy + rect.sh <= sheet.height,
      `${type} (${pack.id}) 的裁剪框超出 ${source.source} 的 ${sheet.width}×${sheet.height} 范围`);
    }
  }
  archive.grid[10 + Math.floor(i / 32)][i % 32].building.type = type;
  if (type === 'bus_stop') city.grid[y][x - 1].building.type = 'grass';
}
for (const [x, pack] of SPRITE_PACKS.entries()) {
  city.grid[1][x].building.type = 'house_medium';
  city.grid[1][x].building.style = pack.id;
}
const restored = decompressGameState(compressGameState(city));
assert.deepEqual(types.map((_, i) => restored?.grid?.[10 + Math.floor(i / 32)][i % 32].building.type), types);
// 分享码省略原版风格，其余风格（包括末尾新增的两套）逐栋保留。
assert.deepEqual(SPRITE_PACKS.map((_, x) => restored?.grid?.[1][x].building.style),
  [undefined, ...SPRITE_PACKS.slice(1).map(pack => pack.id)]);
assert.equal(getPedestrianDestinationType('farmers_market'), 'commercial');
assert.equal(getPedestrianDestinationType('food_burger'), 'commercial');
assert.equal(getPedestrianDestinationType('windmill'), 'industrial');
assert.equal(getPedestrianDestinationType('ferris_wheel'), 'park');
console.log(`✓ ${types.length} 种城市装饰和特色建筑的放置、拆除、风格映射、${sheetSizes.size} 张图集裁剪及分享码兼容性`);

// 独立小地图，排除随机地形和灾害。水电设施自行完工，随后普通建筑才能施工。
let town = createInitialGameState(16);
town.disastersEnabled = false;
for (const row of town.grid) {
  for (const tile of row) tile.building.type = 'grass';
}
town = placeBuilding(town, 2, 2, 'power_plant', null);
town = placeBuilding(town, 5, 2, 'water_tower', null);
town = placeBuilding(town, 2, 5, 'windmill', null);
town = placeBuilding(town, 4, 5, 'brick_apartments', null);
town = placeBuilding(town, 7, 5, 'food_burger', null);
assert.equal(town.grid[5][2].building.constructionProgress, 0);
assert.equal(town.grid[5][2].building.jobs, 0);
assert.equal(town.grid[5][4].building.population, 0);
assert.equal(town.grid[5][7].building.constructionProgress, 100);
assert.equal(town.grid[5][7].building.jobs, BUILDING_STATS.food_burger.maxJobs);

// 电厂和公寓均为 2×2，各需 8 步，在同一游戏日内完成验证。
for (let tick = 0; tick < 16; tick++) town = simulateTick(town);
const mill = town.grid[5][2].building;
const apartments = town.grid[5][4].building;
assert.equal(mill.type, 'windmill');
assert.equal(mill.constructionProgress, 100);
assert.ok(mill.powered && mill.watered && mill.jobs > 0);
assert.equal(apartments.type, 'brick_apartments');
assert.equal(apartments.constructionProgress, 100);
assert.ok(apartments.powered && apartments.watered && apartments.population > 0);
assert.equal(town.grid[5][7].building.jobs, BUILDING_STATS.food_burger.maxJobs);
console.log(`✓ 完工后风车磨坊提供 ${mill.jobs} 个岗位，红砖公寓入住 ${apartments.population} 人，汉堡摊保留即时岗位`);
