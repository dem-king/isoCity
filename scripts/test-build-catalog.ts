// esbuild scripts/test-build-catalog.ts --bundle --platform=node --format=cjs --alias:@=./src --outfile=scripts/.tmp-build-catalog.cjs && node scripts/.tmp-build-catalog.cjs
import assert from 'node:assert/strict';
import { BUILD_GROUPS, BUILD_TOOLS, searchBuildTools, TERRAIN_TOOLS } from '@/components/game/buildCatalog';
import { TOOL_INFO, type Tool } from '@/games/isocity/types/game';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';
import { addRecentTool, clearRecentTools, createRecentToolCycler, getRecentTools } from '@/lib/recentTools';
import { clearFavoriteTools, getFavoriteTools, MAX_FAVORITES, moveFavoriteTool, toggleFavoriteTool } from '@/lib/favoriteTools';
import { defaultQuickSection, locateMobileTool, MOBILE_GROUPS, mobileQuickTools, mobileSections } from '@/components/mobile/mobileBuild';

const retired = ['ramp_up', 'ramp_down'] as const;
const excluded = new Set(['select', 'bulldoze', 'expand_city', 'shrink_city', ...retired]);
const expected = Object.keys(TOOL_INFO).filter(tool => !excluded.has(tool));
assert.deepEqual([...BUILD_TOOLS].sort(), expected.sort(), '所有可选建造工具各收录一次，排除操作和旧版单格匝道');
assert.deepEqual(BUILD_GROUPS.map(g => g.key), [
  'roads', 'zones', 'buildings', 'services', 'transit', 'landscape', 'terrain',
]);
for (const group of BUILD_GROUPS) {
  const pinned = group.sections[0].tools;
  assert.ok(pinned.length > 0 && pinned.length <= 8, group.key + ' 的首页应可一排展示');
  assert.deepEqual(group.tools.slice(0, pinned.length), pinned);
  assert.equal(new Set(group.sections.map(s => s.key)).size, group.sections.length);
  if (group.sections.length > 1) {
    const categories = group.sections.slice(1).flatMap(section => section.tools);
    assert.deepEqual(categories.sort(), [...group.tools].sort(), group.key + ' 除快捷搭配页外，每个工具只属于一个分类');
  }
  for (const section of group.sections) {
    assert.ok(section.tools.length > 0, section.key + ' 分类不能为空');
    assert.equal(new Set(section.tools).size, section.tools.length);
  }
}

const sections = BUILD_GROUPS.flatMap(g => g.sections);
const byKey = (key: string) => sections.find(section => section.key === key)?.tools;
assert.deepEqual(byKey('streetscape'), [
  'tree_cherry', 'lamp_vintage', 'food_coffee', 'bench_park', 'planter_flowers', 'fountain_plaza', 'tree_jacaranda', 'food_icecream',
]);
for (const name of ['nature', 'water', 'street', 'vendor', 'community', 'waterfront', 'fence'] as const) {
  assert.deepEqual(byKey('decor_' + name), getDecorToolsByCategory(name));
}
assert.deepEqual(byKey('terrain'), TERRAIN_TOOLS);
assert.deepEqual(byKey('zoning')?.slice(0, 3), ['zone_residential', 'zone_commercial', 'zone_industrial']);
assert.deepEqual(byKey('elevated'), ['elevated_road', 'elevated_avenue', 'elevated_highway']);
for (const query of ['上匝道', '下匝道', ...retired]) {
  assert.deepEqual(searchBuildTools(query), byKey('elevated'), '旧匝道名称指向高架建造工具');
}
assert.equal(searchBuildTools('地面匝道')[0], 'road_ramp');

const firstMatches: [string, Tool][] = [
  ['树', 'tree_cherry'], ['高铁站', 'grand_rail_terminal'], ['  公交站牌  ', 'bus_stop'], ['住宅区', 'zone_residential'],
  ['派出所', 'police_station'], ['地铁站', 'subway_station'], ['咖啡', 'food_coffee'], ['隧道', 'terrain_tunnel'],
  ['TrEE_ChERRY', 'tree_cherry'], ['High Speed', 'hsr'], ['water tower', 'water_tower'], ['轨道交通', 'rail'],
];
for (const [query, tool] of firstMatches) {
  assert.equal(searchBuildTools(query)[0], tool, '优先显示 ' + query);
}
assert.deepEqual(searchBuildTools('  '), BUILD_TOOLS);
assert.deepEqual(searchBuildTools('火星中转港不存在'), []);
assert.deepEqual(new Set(searchBuildTools('小吃与摊位')), new Set(byKey('decor_vendor')));
assert.deepEqual(new Set(searchBuildTools('农业')), new Set(byKey('agriculture')));
assert.deepEqual(searchBuildTools('街景搭配'), byKey('streetscape'));
assert.ok(searchBuildTools('保留坡上的树木').includes('terrain_raise'), '仍能按说明文字搜索');
const trees = searchBuildTools('树', message => message === 'Tree' ? '树木' : message);
assert.equal(trees[0], 'tree_cherry');
assert.ok(trees.indexOf('terrain_raise') > trees.indexOf('tree'), '树木名称优先于地形说明');
assert.equal(trees.length, new Set(trees).size);
assert.equal(searchBuildTools('Hôpital', message => message === 'Hospital' ? 'Hôpital' : message)[0], 'hospital');
console.log('建造目录回归通过：%d 大类，%d 个可选工具，已核验搭配、分类、别称和多语言搜索。', BUILD_GROUPS.length, BUILD_TOOLS.length);

// 老玩家的快捷栏可能同时保存着旧工具、重复记录和仍然可用的素材。
const stored = JSON.stringify(['road', 'ramp_down', 'road', 'ramp_up', 'rail', 'select', 'unknown']);
Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: { getItem: () => stored } } });
try {
  assert.deepEqual(getFavoriteTools(), ['road', 'rail']);
  assert.deepEqual(getRecentTools(), ['road', 'rail']);
} finally {
  Reflect.deleteProperty(globalThis, 'window');
}
clearFavoriteTools();
clearRecentTools();
for (const tool of retired) {
  assert.equal(toggleFavoriteTool(tool), false);
  assert.equal(locateMobileTool(tool, {}), null);
  addRecentTool(tool);
}
assert.deepEqual(getFavoriteTools(), []);
assert.deepEqual(getRecentTools(), []);

// 无 window 时先创建轮换器，再模拟 GameContext.setTool 在每次切换后更新最近列表。
const cycle = createRecentToolCycler();
assert.equal(cycle('select'), undefined);
for (const mode of ['select', 'bulldoze', 'expand_city', 'shrink_city'] as const) addRecentTool(mode);
assert.deepEqual(getRecentTools(), []);
addRecentTool('road');
assert.equal(cycle('road'), 'road');
addRecentTool('food_coffee');
addRecentTool('lamp_vintage');
addRecentTool('tree_cherry');

let selected: Tool = 'tree_cherry';
for (const expected of ['lamp_vintage', 'food_coffee', 'road', 'tree_cherry', 'lamp_vintage'] as const) {
  const before = getRecentTools();
  assert.equal(cycle(selected), expected);
  assert.equal(getRecentTools(), before, '查询下一项不应直接改写最近列表');
  selected = expected;
  addRecentTool(selected);
  assert.equal(getRecentTools()[0], selected);
}
assert.deepEqual(getRecentTools(), ['lamp_vintage', 'tree_cherry', 'road', 'food_coffee']);
assert.equal(createRecentToolCycler()(selected), 'tree_cherry', '不同游戏实例不共享轮换位置');
addRecentTool('road');
assert.equal(cycle('road'), 'lamp_vintage', '手动改选后基于当前列表重新轮换');
addRecentTool('lamp_vintage');
addRecentTool('food_coffee');
addRecentTool('lamp_vintage');
assert.equal(cycle('lamp_vintage'), 'food_coffee', '选中项和列表长度相同，但中间手选改变了顺序');
addRecentTool('food_coffee');
assert.equal(cycle('select'), 'food_coffee', '从选择模式切回最近的一项');
clearRecentTools();
assert.equal(cycle('food_coffee'), undefined, '清空记录后不沿用旧的轮换顺序');
console.log('最近工具回归通过：连续轮换、手动选择、实例隔离和清空记录。');

const collection = BUILD_TOOLS.slice(0, MAX_FAVORITES);
for (const tool of collection) assert.equal(toggleFavoriteTool(tool), true);
assert.deepEqual(getFavoriteTools(), collection);
assert.equal(toggleFavoriteTool('tree_cherry'), false, '已满时不能挤掉旧收藏');
assert.deepEqual(getFavoriteTools(), collection);
moveFavoriteTool(collection[0], collection[8]);
assert.deepEqual(getFavoriteTools(), [...collection.slice(1, 9), collection[0], ...collection.slice(9)]);
moveFavoriteTool(collection[0], collection[1]);
assert.deepEqual(getFavoriteTools(), collection);
assert.equal(toggleFavoriteTool(collection[0]), false);
assert.equal(toggleFavoriteTool('tree_cherry'), true);
assert.deepEqual(getFavoriteTools(), [...collection.slice(1), 'tree_cherry']);
clearFavoriteTools();
console.log('收藏回归通过，已核验顺序、容量和跨页移动。');

const mobileGroups = MOBILE_GROUPS.filter(group => group.key !== 'quick');
const mobileTools = mobileGroups.flatMap(group => mobileSections(group.key, [], []).flatMap(section => section.tools));
assert.deepEqual(new Set(mobileTools), new Set(BUILD_TOOLS));
for (const tool of BUILD_TOOLS) {
  const found = locateMobileTool(tool, {});
  assert.ok(found, tool + ' 可从取样、搜索和工具提示回到子类');
  assert.ok(mobileSections(found.group, [], []).some(s => s.key === found.section && s.tools.includes(tool)));
}
assert.deepEqual(locateMobileTool('tree_cherry', { landscape: 'decor_nature' }), { group: 'landscape', section: 'decor_nature' });
assert.deepEqual(locateMobileTool('tree_cherry', { landscape: 'decor_vendor' }), { group: 'landscape', section: 'streetscape' });
assert.equal(locateMobileTool('bulldoze', {}), null);
assert.deepEqual(mobileQuickTools([], []), ['rail', 'zone_residential', 'zone_commercial', 'zone_industrial']);
assert.deepEqual(mobileQuickTools(['lamp_vintage', 'tree_cherry'], ['tree_cherry', 'food_coffee']).slice(0, 3),
  ['lamp_vintage', 'tree_cherry', 'food_coffee']);
assert.equal(defaultQuickSection([], []), 'starter');
assert.equal(defaultQuickSection([], ['road']), 'recent');
assert.equal(defaultQuickSection(['rail'], ['road']), 'favorites');
console.log('手机建造目录回归通过，已核对全部工具归类、切换子类和快捷素材去重。');
