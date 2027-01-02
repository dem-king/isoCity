// 教育类建筑回归：目录/档案、学位成长、覆盖/预算/需求联动、写实服务节点、通学容量与分享码兼容。
// 运行：esbuild scripts/test-education.ts --bundle --platform=node --format=cjs --alias:@=./src --outfile=scripts/.tmp-education-test.cjs && node scripts/.tmp-education-test.cjs
import assert from 'node:assert/strict';
import { TOOL_INFO, BUILDING_STATS, type BuildingType } from '@/types/game';
import {
  createInitialGameState, simulateTick, placeBuilding, bulldozeTile,
  SERVICE_CONFIG, SERVICE_BUILDING_TYPES, getBuildingEffectSummary, getBuildingSize,
  getServiceRange, getServiceUpgradeInfo,
} from '@/lib/simulation';
import {
  LANDMARK_BY_TYPE, isLandmarkBuildingType, getLandmarkCategory, getLandmarkToolsByCategory,
  LANDMARK_RECREATION, LANDMARK_AURA_TABLE, LANDMARK_VISITOR_TYPES,
} from '@/games/isocity/types/landmarks';
import {
  EDUCATION_DEFINITIONS, EDUCATION_PROFILES, EDUCATION_BUILDING_TYPES, SCHOOL_BUILDING_TYPES,
  getEducationProfile, getEducationCapacity, isEducationBuildingType, isSchoolBuildingType,
} from '@/games/isocity/types/education';
import { selectSpriteSource } from '@/components/game/buildingSprite';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { computeServiceNodes } from '@/games/isocity/realism/services';
import { collectAccessibilityAnchors } from '@/games/isocity/realism/urban';
import { resolveRealismConfig } from '@/games/isocity/config/realism';
import { computeClock } from '@/games/isocity/realism/clock';
import { buildCityIndex } from '@/components/game/cityLife/cityIndex';

const NEW_TYPES = [
  'kindergarten', 'primary_school', 'middle_school', 'high_school',
  'vocational_school', 'public_library', 'special_education_school', 'international_school',
] as const;

let passed = 0;
function ok(msg: string) { passed++; console.log('  ✓ ' + msg); }

function blankCity(size: number, name = 'EduTown') {
  const state = createInitialGameState(size, name);
  state.disastersEnabled = false;
  for (const row of state.grid) {
    for (const tile of row) {
      tile.zone = 'none';
      tile.building.type = 'grass';
      tile.building.level = 1;
      tile.building.population = 0;
      tile.building.jobs = 0;
      tile.building.constructionProgress = 100;
      tile.building.abandoned = false;
      tile.building.onFire = false;
    }
  }
  return state;
}

/** 直接在对角位置放一栋已完工的教育建筑（不走扣费/施工，便于比较差异） */
function stampEdu(state: ReturnType<typeof blankCity>, x: number, y: number, type: BuildingType, extra: Partial<{ level: number; abandoned: boolean; constructionProgress: number }> = {}) {
  const { width, height } = getBuildingSize(type);
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const tile = state.grid[y + dy][x + dx];
      tile.building.type = 'empty';
      tile.building.level = 1;
    }
  }
  const origin = state.grid[y][x];
  origin.building.type = type;
  origin.building.level = extra.level ?? 1;
  origin.building.abandoned = extra.abandoned ?? false;
  origin.building.constructionProgress = extra.constructionProgress ?? 100;
  origin.building.powered = true;
  origin.building.watered = true;
}

console.log('1) 教育目录与档案');
{
  assert.equal(EDUCATION_DEFINITIONS.length, 8);
  assert.equal(EDUCATION_BUILDING_TYPES.length, 10, '学校 + 大学 + 8 个新增 = 10 个教育类建筑');
  assert.equal(SCHOOL_BUILDING_TYPES.length, 9, '图书馆不招收在读学位，不算学校');
  assert.equal(isEducationBuildingType('school'), true);
  assert.equal(isEducationBuildingType('university'), true);
  assert.equal(isEducationBuildingType('hospital'), false);
  assert.equal(isSchoolBuildingType('public_library'), false);
  assert.equal(isSchoolBuildingType('primary_school'), true);

  const categoryTools = getLandmarkToolsByCategory('education');
  assert.deepEqual(categoryTools, [...NEW_TYPES], '教育分类工具顺序与定义一致');

  for (const type of NEW_TYPES) {
    const def = LANDMARK_BY_TYPE[type as keyof typeof LANDMARK_BY_TYPE];
    assert.ok(def, `${type} 已注册为地标`);
    assert.equal(isLandmarkBuildingType(type), true);
    assert.equal(def.sheet, 'education');
    assert.equal(getLandmarkCategory(type as never), 'education');
    const profile = getEducationProfile(type)!;
    assert.ok(profile, `${type} 有教育档案`);
    assert.equal(profile.stage, EDUCATION_PROFILES[type].stage);

    // 工具、统计、占地与档案一致
    const info = TOOL_INFO[type as keyof typeof TOOL_INFO];
    assert.ok(info && info.cost > 0, `${type} 可在工具栏购买`);
    assert.equal(info.size, def.size);
    assert.equal(BUILDING_STATS[type as keyof typeof BUILDING_STATS].maxJobs, def.maxJobs);
    const size = getBuildingSize(type as BuildingType);
    assert.deepEqual(size, { width: def.size, height: def.size });
    assert.ok(SERVICE_BUILDING_TYPES.has(type as BuildingType), `${type} 是可升级服务建筑`);
    assert.ok(SERVICE_CONFIG[type], `${type} 有服务覆盖配置`);
    assert.equal(SERVICE_CONFIG[type].range, profile.range, `${type} 覆盖半径取自教育档案`);
    assert.equal(SERVICE_CONFIG[type].type, 'education');

    // 升级预览按档案半径计算
    const b = { ...blankCity(32).grid[0][0].building, type: type as BuildingType, level: 1, constructionProgress: 100 };
    const preview = getServiceUpgradeInfo(b, 1e9)!;
    assert.equal(preview.range, profile.range);
    assert.equal(preview.next?.range, getServiceRange(profile.range, 2));

    // 面板效果说明不含空值且能看到学段
    const summary = getBuildingEffectSummary(type as BuildingType, 1).join('\n');
    assert.ok(summary.includes(profile.stageName), `${type} 效果说明包含学段 ${profile.stageName}`);
    // 地价光环
    assert.equal(LANDMARK_AURA_TABLE[type as keyof typeof LANDMARK_AURA_TABLE]?.radius, def.auraRadius);
  }
  // 图书馆可进入、被公交覆盖，且是休闲目的地
  assert.ok(LANDMARK_VISITOR_TYPES.includes('public_library'));
  assert.ok((LANDMARK_RECREATION as readonly string[]).includes('public_library'));
  ok('8 种新增教育地标定义、分类、档案、覆盖半径与升级预览一致');

  // 学位与通学容量随等级 ×1.5^(level-1)
  assert.equal(getEducationCapacity('primary_school', 1), 600);
  assert.equal(getEducationCapacity('primary_school', 2), 900);
  assert.equal(getEducationCapacity('primary_school', 3), 1350);
  assert.equal(getEducationCapacity('school', 1), 160);
  assert.equal(getEducationCapacity('university', 1), 260);
  assert.equal(getEducationCapacity('public_library', 1), 0);
  assert.equal(getEducationCapacity('kindergarten', 2), 270);
  ok('学位规模按等级成长，图书馆不设学位');
}

console.log('2) 精灵图集映射');
{
  for (const type of NEW_TYPES) {
    const building = { ...blankCity(32).grid[0][0].building, type: type as BuildingType, constructionProgress: 100 };
    const src = selectSpriteSource(type as BuildingType, building, 3, 3);
    const def = LANDMARK_BY_TYPE[type as keyof typeof LANDMARK_BY_TYPE];
    assert.equal(src.variantType, 'extra', `${type} 走附录图集`);
    assert.equal(src.source, '/assets/sprites_education.png');
    assert.equal(src.extraSheetId, 'landmark-education');
    assert.deepEqual(src.variant, { row: def.row, col: def.col }, `${type} 单元格坐标与定义一致`);
    // 施工中/废弃时仍能解析到图集（不会变成空白）
    const building2 = { ...building, constructionProgress: 30, abandoned: true };
    const src2 = selectSpriteSource(type as BuildingType, building2, 3, 3);
    assert.equal(src2.extraSheetId, 'landmark-education');
  }
  ok('8 种建筑都能从 education 图集取到正确单元格');
}

console.log('3) 放置与拆除');
{
  for (const type of NEW_TYPES) {
    const size = (LANDMARK_BY_TYPE[type as keyof typeof LANDMARK_BY_TYPE]).size;
    const state = blankCity(24);
    state.stats = { ...state.stats, money: 1e9 };
    const placed = placeBuilding(state, 6, 6, type as BuildingType, null);
    assert.notEqual(placed, state, `${type} 可放置`);
    assert.equal(placed.grid[6][6].building.type, type);
    assert.equal(placed.grid[6][6].building.level, 1);
    // 拆除左上角会清掉整栋建筑
    const cleared = bulldozeTile(placed, 6, 6);
    assert.notEqual(cleared.grid[6][6].building.type, type, `${type} 可拆除`);
    // 放在编号边缘也安全（不越界）
    const placedEdge = placeBuilding(state, 24 - size, 24 - size, type as BuildingType, null);
    assert.equal(placedEdge.grid[24 - size][24 - size].building.type, type);
  }
  ok('8 种建筑均可按各自占地放置、边缘放置与拆除');
}

console.log('4) 教育覆盖半径（主模拟）');
{
  const state = blankCity(32);
  stampEdu(state, 10, 10, 'primary_school'); // 半径 9
  stampEdu(state, 10, 24, 'kindergarten');   // 半径 6
  const next = simulateTick(state);
  const svc = next.services.education;
  assert.ok(Math.abs(svc[10][18] - (1 - 8 / 9) * 100) < 1e-6, `小学 8 格处覆盖应衰减到 ${((1 - 8 / 9) * 100).toFixed(2)}，实际 ${svc[10][18]}`);
  assert.equal(svc[10][20], 0, '小学 10 格处超出半径');
  assert.ok(svc[24][15] > 0, '幼儿园 5 格处有覆盖');
  assert.equal(svc[24][17], 0, '幼儿园 7 格处超出半径');
  // 施工中 / 废弃不提供覆盖
  const c = blankCity(32);
  stampEdu(c, 10, 10, 'high_school', { constructionProgress: 60 });
  stampEdu(c, 18, 18, 'middle_school', { abandoned: true });
  const cNext = simulateTick(c);
  assert.equal(cNext.services.education[10][10], 0, '施工中不产生教育覆盖');
  assert.equal(cNext.services.education[18][18], 0, '废弃不产生教育覆盖');
  ok('覆盖按学段半径衰减，施工中/废弃不计入');
}

console.log('5) 教育预算与维护费');
{
  const state = blankCity(32);
  const base = simulateTick(state);
  assert.equal(base.budget.education.cost, 0);
  let s = blankCity(32);
  stampEdu(s, 4, 4, 'kindergarten');                  // 15
  stampEdu(s, 10, 4, 'school');                       // 30
  stampEdu(s, 16, 4, 'international_school');         // 140
  stampEdu(s, 22, 4, 'public_library');               // 35
  const t = simulateTick(s);
  assert.equal(t.budget.education.cost, 15 + 30 + 140 + 35);
  ok('教育预算维护费按档案逐栋累加（15+30+140+35=220）');
}

console.log('6) 教育配套对需求的真实拉动');
{
  const run = (setup: (s: ReturnType<typeof blankCity>) => void) => {
    const s = blankCity(32);
    setup(s);
    return simulateTick(s).stats.demand;
  };
  const d0 = run(() => {});
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

  // 需求每 tick 按固定比例向目标值平滑（simulateTick 的 smoothingFactor）。
  // 先用图书馆（居住 +3）测出首 tick 的实际生效比例，后续断言换算回目标增量，避免依赖平滑系数常量。
  const dLibrary = run((s) => { stampEdu(s, 4, 4, 'public_library'); });
  const rawFactor = (dLibrary.residential - d0.residential) / 3;
  assert.ok(rawFactor > 0 && rawFactor <= 1, `需求平滑系数应在 (0,1]，实际 ${rawFactor}`);
  const gain = (delta: number) => delta / rawFactor;

  const dPrimary = run((s) => { stampEdu(s, 4, 4, 'primary_school'); });
  assert.ok(near(gain(dPrimary.residential - d0.residential), 3), `小学居住需求 +3（实际 +${gain(dPrimary.residential - d0.residential)}）`);
  assert.equal(dPrimary.commercial, d0.commercial);
  assert.equal(dPrimary.industrial, d0.industrial);

  const dFull = run((s) => {
    stampEdu(s, 4, 4, 'primary_school');      // +3 居
    stampEdu(s, 8, 4, 'middle_school');       // +3 居
    stampEdu(s, 12, 4, 'high_school');        // +4 居
    stampEdu(s, 16, 4, 'public_library');     // +3 居
    stampEdu(s, 20, 4, 'international_school'); // +5 居，+3 商
  });
  assert.ok(near(gain(dFull.residential - d0.residential), 18), `完中+国际学校+图书馆居住需求 +18（实际 +${gain(dFull.residential - d0.residential)}）`);
  assert.ok(near(gain(dFull.commercial - d0.commercial), 3), `国际学校商业需求 +3（实际 +${gain(dFull.commercial - d0.commercial)}）`);

  const dCap = run((s) => {
    stampEdu(s, 4, 4, 'international_school'); // +5
    stampEdu(s, 8, 4, 'international_school'); // +10
    stampEdu(s, 12, 4, 'international_school'); // +15
    stampEdu(s, 16, 4, 'international_school'); // +20
    stampEdu(s, 20, 4, 'international_school'); // +25 → 封顶 18 居 / 封顶 6 商
  });
  assert.ok(near(gain(dCap.residential - d0.residential), 18), '居住需求加成封顶 +18');
  assert.ok(near(gain(dCap.commercial - d0.commercial), 6), '商业需求加成封顶 +6');

  const dVoc = run((s) => { stampEdu(s, 4, 4, 'vocational_school'); });
  assert.ok(near(gain(dVoc.industrial - d0.industrial), 8), `职业学校工业需求 +8（实际 +${gain(dVoc.industrial - d0.industrial)}）`);
  assert.equal(dVoc.residential, d0.residential);
  const dVoc3 = run((s) => {
    stampEdu(s, 4, 4, 'vocational_school');
    stampEdu(s, 8, 4, 'vocational_school');
    stampEdu(s, 12, 4, 'vocational_school');
  });
  assert.ok(near(gain(dVoc3.industrial - d0.industrial), 16), '工业需求加成封顶 +16');

  // 废弃 / 未完工的学校不提供加成
  const dAbandoned = run((s) => { stampEdu(s, 4, 4, 'public_library', { abandoned: true }); });
  assert.equal(dAbandoned.residential, d0.residential, '废弃图书馆不加成');
  const dBuilding = run((s) => { stampEdu(s, 4, 4, 'high_school', { constructionProgress: 50 }); });
  assert.equal(dBuilding.residential, d0.residential, '施工中的高中不加成');
  ok('居住/商业/工业需求加成与封顶、废弃与施工中排除全部符合预期');
}

console.log('7) 写实层：服务节点容量与可接受通学时间');
{
  const cfg = resolveRealismConfig();
  const clock = computeClock(2026, 3, 4, 48); // 周三 12:00，非假期
  const build = (type: BuildingType, level = 1) => {
    const state = blankCity(16);
    stampEdu(state, 5, 5, type, { level });
    for (let y = 4; y <= 8; y++) {
      state.grid[y][7].building.type = 'road';
      state.grid[y][7].zone = 'none';
    }
    return state;
  };
  const p = getEducationProfile('primary_school')!;
  const nodesPrimary = computeServiceNodes(build('primary_school').grid, 16, {}, clock, cfg);
  const nodePrimary = nodesPrimary.find(n => n.id === 'education:5,5');
  assert.ok(nodePrimary, '小学生成写实教育节点');
  assert.equal(nodePrimary!.type, 'education');
  assert.equal(nodePrimary!.capacity, p.serviceCapacity);
  const etaKeys = [...(nodePrimary!.etaCache as Map<string, number>).keys()];
  assert.ok(etaKeys.some(k => k.startsWith('7,')), `小学节点能沿相邻道路计算 ETA（${etaKeys.length} 条）`);

  // 等级提升：写实服务容量每级 +25%，教育锚点权重 ×等级
  const nodesL2 = computeServiceNodes(build('primary_school', 2).grid, 16, {}, clock, cfg);
  assert.equal(nodesL2.find(n => n.id === 'education:5,5')!.capacity, Math.round(p.serviceCapacity * 1.25));
  const pL2 = build('primary_school', 2);
  const anchorL2 = collectAccessibilityAnchors(pL2.grid, 16).find(a => a.x === 5 && a.y === 5)!;
  assert.equal(anchorL2.weight, p.accessWeight * 2, '教育锚点权重随等级线性提升');

  const k = getEducationProfile('kindergarten')!;
  const nodesK = computeServiceNodes(build('kindergarten').grid, 16, {}, clock, cfg);
  const nodeK = nodesK.find(n => n.id === 'education:5,5')!;
  assert.equal(nodeK.capacity, k.serviceCapacity);
  assert.ok(nodeK.capacity < nodePrimary!.capacity, '幼儿园服务容量小于小学');

  // 可达性锚点权重取自档案
  const anchors = collectAccessibilityAnchors(build('high_school').grid, 16);
  const eduAnchor = anchors.find(a => a.x === 5 && a.y === 5);
  const hp = getEducationProfile('high_school')!;
  assert.ok(eduAnchor, '高中生成可达性锚点');
  assert.equal(eduAnchor!.weight, hp.accessWeight);
  assert.equal(eduAnchor!.tauScale, 1.1);

  // 大学 tauScale 1.2
  const uniAnchors = collectAccessibilityAnchors(build('university').grid, 16);
  const uniAnchor = uniAnchors.find(a => a.x === 5 && a.y === 5);
  assert.equal(uniAnchor!.tauScale, 1.2);
  assert.equal(uniAnchor!.weight, getEducationProfile('university')!.accessWeight);
  ok('写实服务节点容量、沿路 ETA 与可达性锚点按学段档案生效');
}

console.log('8) 城市生活：通学学校索引与容量');
{
  const state = blankCity(16);
  stampEdu(state, 4, 4, 'primary_school');
  state.grid[4][6].building.type = 'road';
  state.grid[5][6].building.type = 'road';
  stampEdu(state, 9, 4, 'public_library');
  state.grid[4][11].building.type = 'road';
  state.grid[5][11].building.type = 'road';
  const idx = buildCityIndex({ grid: state.grid, gridSize: 16, version: 1 });
  const primary = idx.schools.find(s => s.type === 'primary_school');
  assert.ok(primary, '小学进入通学学校索引');
  assert.equal(primary!.role, 'school');
  assert.equal(primary!.capacity, getEducationProfile('primary_school')!.tripCapacity);
  assert.ok(!idx.schools.some(s => s.type === 'public_library'), '图书馆不是通学学校（走文化休闲）');
  // 升级后容量 ×1.5
  stampEdu(state, 4, 4, 'primary_school', { level: 2 });
  const idx2 = buildCityIndex({ grid: state.grid, gridSize: 16, version: 1 });
  const primary2 = idx2.schools.find(s => s.type === 'primary_school')!;
  assert.equal(primary2.capacity, Math.round(getEducationProfile('primary_school')!.tripCapacity * 1.5));
  ok('通学学校索引覆盖新学校，容量取自教育档案并随等级成长');
}

console.log('9) 分享码兼容');
{
  const state = blankCity(32);
  NEW_TYPES.forEach((type, i) => {
    stampEdu(state, 2 + i * 3, 2, type as BuildingType);
  });
  const compressed = compressGameState(state);
  const restored = decompressGameState(compressed);
  assert.ok(restored && restored.grid, '分享码可解压');
  for (const type of NEW_TYPES) {
    const found = restored!.grid!.flat().some(t => t.building.type === type);
    assert.ok(found, `分享码往返保留 ${type}`);
  }
  // 经典 school / university 依然保留
  const state2 = blankCity(32);
  stampEdu(state2, 4, 4, 'school');
  stampEdu(state2, 10, 4, 'university');
  const restored2 = decompressGameState(compressGameState(state2));
  assert.ok(restored2!.grid!.flat().some(t => t.building.type === 'school'));
  assert.ok(restored2!.grid!.flat().some(t => t.building.type === 'university'));
  ok('新增教育建筑可随分享码压缩解压，原有学校/大学编号不变');
}

console.log(`\n全部通过：${passed} 项检查`);
