// 公共交通（公交线路 / 高铁轨道 / 动车组交路 / 港口货运 / 写实通勤）自测脚本
// 运行：npm run test:transit
import { createInitialGameState, placeBuilding } from '@/lib/simulation';
import { resolveRealismConfig, TICK_MINUTES } from '@/games/isocity/config/realism';
import { computeClock } from '@/games/isocity/realism/clock';
import { runTrafficLayer } from '@/games/isocity/realism/traffic';
import {
  planBusLines,
  collectBusDepots,
  collectBusStops,
  busLineSignature,
  findRoadPath,
  busFleetSizes,
} from '@/games/isocity/transit/busNetwork';
import { createDefaultMetrics, migrateGameState } from '@/games/isocity/realism/state';
import {
  isRailTile,
  isRailStationTile,
  isHighSpeedViaductTile,
  countRailTiles,
  findRailStations,
  getAdjacentRail,
  findPathOnRails,
} from '@/components/game/railSystem';
import { findInterchangeHubs, INTERCHANGE_MAX_GAP } from '@/games/isocity/transit/interchange';
import { collectAccessibilityAnchors } from '@/games/isocity/realism/urban';
import { worldPoint } from '@/components/game/follow/targets';
import { createActors3D } from '@/components/game/roam/actors3d';
import { disposeGroup } from '@/components/game/roam/cityLayers';
import {
  spawnTrainOnLine,
  spawnHighSpeedTrain,
  spawnTrain,
  updateTrain,
  MIN_HSR_TRACK_TILES,
  HSR_CARRIAGE_COUNTS,
} from '@/components/game/trainSystem';
import { getWaterFeatures } from '@/components/game/gridFinders';
import { requiresWaterAdjacency, getBuildingSize, createBridgesOnPath } from '@/lib/simulation';
import { compressGameState, decompressGameState } from '@/lib/shareState';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean, extra?: unknown) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.log(`  ✗ ${name}`, extra ?? '');
  }
}

function makeTile(type: string, extra: any = {}) {
  return {
    x: 0, y: 0, zone: 'none',
    building: {
      type, level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 10, constructionProgress: 100, abandoned: false,
      ...(extra.building ?? {}),
    },
    landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    ...extra,
  };
}

function makeGrid(size: number, filler = 'grass') {
  const grid: any[] = [];
  for (let y = 0; y < size; y++) {
    const row: any[] = [];
    for (let x = 0; x < size; x++) {
      const t = makeTile(filler);
      t.x = x;
      t.y = y;
      row.push(t);
    }
    grid.push(row);
  }
  return grid;
}

/** 用 placeBuilding 真实落位 2×2 地标 */
function placeLandmark(state: any, x: number, y: number, type: string) {
  return placeBuilding(state, x, y, type as any, null);
}

function makeGrassState(size: number) {
  const state: any = createInitialGameState(30, 'TransitTest');
  state.gridSize = size;
  state.grid = makeGrid(size);
  state.stats.money = 1_000_000;
  state.selectedTool = 'select';
  return state;
}

// ---------------------------------------------------------------------------
console.log('1) 公交线路规划：总站串联站牌生成闭合环线');
{
  const size = 20;
  const grid = makeGrid(size);
  for (let x = 1; x <= 18; x++) grid[10][x] = makeTile('road');
  for (let y = 2; y <= 15; y++) grid[y][10] = makeTile('road');
  // 公交总站（2×2，位于 (12,8) 占 (12..13, 8..9)，紧邻 y=10 道路）
  let state = makeGrassState(size);
  state.grid = grid;
  state = placeLandmark(state, 12, 8, 'bus_terminal');
  check('公交总站 2×2 落位成功', state.grid[8][12].building.type === 'bus_terminal' && state.grid[9][13].building.type === 'empty');
  grid[8][12].building.type = 'bus_terminal';
  grid[9][12].building.type = 'empty';
  grid[8][13].building.type = 'empty';
  grid[9][13].building.type = 'empty';

  // 4 个公交站牌（都紧邻道路）
  const stopPositions = [[3, 9], [16, 9], [9, 6], [11, 8]];
  for (const [sx, sy] of stopPositions) {
    grid[sy][sx] = makeTile('bus_stop');
  }

  check('collectBusDepots 找到 1 个接路总站', collectBusDepots(grid, size).length === 1, collectBusDepots(grid, size));
  check('collectBusStops 找到 4 个接路站牌', collectBusStops(grid, size).length === 4, collectBusStops(grid, size).length);

  const lines = planBusLines(grid, size);
  check('自动规划出 1 条公交线路', lines.length === 1, lines.length);
  const line = lines[0];
  check('线路停靠 4 个站牌', line && line.stops.length === 4, line?.stops.length);
  check('环线首尾都在车场出入口', line.path[0].x === line.depotRoad.x && line.path[0].y === line.depotRoad.y &&
    line.path[line.path.length - 1].x === line.depotRoad.x && line.path[line.path.length - 1].y === line.depotRoad.y);
  let adjacentOk = true;
  for (let i = 1; i < line.path.length; i++) {
    const d = Math.abs(line.path[i].x - line.path[i - 1].x) + Math.abs(line.path[i].y - line.path[i - 1].y);
    if (d !== 1) { adjacentOk = false; break; }
  }
  check('环线路径逐格四邻相接', adjacentOk);
  check('环线只经过可通车道路', line.path.every((p) => grid[p.y][p.x].building.type === 'road'));
  check('站牌下标数量与站牌数一致', line.stopPathIndices.length === line.stops.length);
  const stopsMatch = line.stopPathIndices.every((idx, i) => {
    const tile = line.path[idx];
    return tile.x === line.stops[i].roadX && tile.y === line.stops[i].roadY;
  });
  check('每个站牌停靠点与路径下标一一对应', stopsMatch, { indices: line.stopPathIndices, stops: line.stops });
  check('线路长度记录正确', line.length === line.path.length - 1 && line.length >= 8);
  check('线路规划结果确定（同输入同签名）', busLineSignature(planBusLines(grid, size)) === busLineSignature(lines));
  check('配车数按线路长度分配并受总额上限约束', (() => {
    const fake = [{ length: 12 }, { length: 30 }, { length: 90 }] as any;
    const f = busFleetSizes(fake, 35);
    const capped = busFleetSizes(fake, 2);
    const real = busFleetSizes(lines, 35);
    return f[0] === 1 && f[1] === 2 && f[2] === 3 &&
      capped[0] === 1 && capped[1] === 1 && capped[2] === 0 &&
      real.length === 1 && real[0] >= 1 && real[0] <= 3;
  })());

  // 总站不接路：不规划线路
  const gridNoRoad = makeGrid(size);
  gridNoRoad[8][12] = makeTile('bus_terminal');
  gridNoRoad[9][12] = makeTile('empty');
  gridNoRoad[8][13] = makeTile('empty');
  gridNoRoad[9][13] = makeTile('empty');
  gridNoRoad[9][3] = makeTile('bus_stop');
  gridNoRoad[9][16] = makeTile('bus_stop');
  check('总站不接路或站牌不接路时不开线', planBusLines(gridNoRoad, size).length === 0);

  // 只有 1 个接路站牌：不开线
  const gridOneStop = makeGrid(size);
  for (let x = 1; x <= 18; x++) gridOneStop[10][x] = makeTile('road');
  for (const [sx, sy] of [[12, 8], [9, 12], [8, 13]]) { /* noop */ void sx; void sy; }
  gridOneStop[8][12] = makeTile('bus_terminal');
  gridOneStop[9][12] = makeTile('empty');
  gridOneStop[8][13] = makeTile('empty');
  gridOneStop[9][13] = makeTile('empty');
  gridOneStop[9][3] = makeTile('bus_stop');
  check('少于 2 个站牌时不开线', planBusLines(gridOneStop, size).length === 0);

  check('findRoadPath 不可达返回 null', findRoadPath(grid, size, 2, 10, 9, 10) !== null && findRoadPath(gridNoRoad, size, 9, 3, 9, 16) === null);
}

console.log('2) 落位规则：公交站/高铁轨道/高铁站');
{
  const size = 32;
  let state = makeGrassState(size);
  // 道路 y=5
  for (let x = 0; x < size; x++) state.grid[5][x] = makeTile('road');

  // 公交站必须紧邻机动车道
  const rejected = placeBuilding({ ...state, selectedTool: 'bus_stop' }, 8, 2, 'bus_stop', null);
  check('不临路的公交站无法落位', rejected === state || rejected.grid[2][8].building.type !== 'bus_stop');
  const accepted = placeBuilding({ ...state, selectedTool: 'bus_stop' }, 8, 4, 'bus_stop', null);
  check('紧邻机动车道的公交站可落位', accepted.grid[4][8].building.type === 'bus_stop');
  check('公交站为 1×1 建筑', getBuildingSize('bus_stop').width === 1 && getBuildingSize('bus_stop').height === 1);

  // 高铁轨道
  state = { ...state, selectedTool: 'hsr' };
  const afterHsr = placeBuilding(state, 3, 7, 'rail', null);
  check('高铁工具铺设轨道带 railGrade=high_speed', afterHsr.grid[7][3].building.type === 'rail' && afterHsr.grid[7][3].building.railGrade === 'high_speed');

  // 普铁工具铺在草地上是普通铁路
  const afterRail = placeBuilding({ ...afterHsr, selectedTool: 'rail' }, 4, 7, 'rail', null);
  check('普铁工具铺设普通铁路（无 railGrade）', afterRail.grid[7][4].building.type === 'rail' && afterRail.grid[7][4].building.railGrade === undefined);

  // 普铁不能铺到高铁轨道上；高铁不能铺到普通铁路上
  const railOnHsr = placeBuilding({ ...afterHsr, selectedTool: 'rail' }, 3, 7, 'rail', null);
  check('普通铁路不能铺在高铁轨道上', railOnHsr === afterHsr || railOnHsr.grid[7][3].building.railGrade === 'high_speed');
  const hsrOnRail = placeBuilding({ ...afterRail, selectedTool: 'hsr' }, 4, 7, 'rail', null);
  check('高铁轨道不能铺在普通铁路上', hsrOnRail === afterRail || hsrOnRail.grid[7][4].building.railGrade === undefined);

  // 高铁不设平交道口：不能把高铁铺到汽车道上，也不能把汽车道压到高铁轨道上
  const hsrOnRoad = placeBuilding({ ...state, selectedTool: 'hsr' }, 10, 5, 'rail', null);
  check('高铁轨道不能与机动车道平交', hsrOnRoad === state || hsrOnRoad.grid[5][10].building.type === 'road');
  const roadOnHsr = placeBuilding({ ...afterHsr, selectedTool: 'road' }, 3, 7, 'road', null);
  check('机动车道不能覆盖高铁轨道', roadOnHsr === afterHsr || roadOnHsr.grid[7][3].building.type === 'rail');
  // 普通铁路仍可与道路平交（保留旧能力）
  const railOnRoad = placeBuilding({ ...state, selectedTool: 'rail' }, 10, 5, 'rail', null);
  check('普通铁路仍可与道路平交（叠层）', railOnRoad !== state && railOnRoad.grid[5][10].hasRailOverlay === true);

  // 高铁站（12×2）
  const withStation = placeLandmark({ ...state, selectedTool: 'select' }, 14, 10, 'grand_rail_terminal');
  check('中央火车总站 12×2 落位成功', withStation.grid[10][14].building.type === 'grand_rail_terminal' &&
    withStation.grid[11][25].building.type === 'empty');
  // 普通铁路不能贴到高铁站占地上
  const railOnStation = placeBuilding({ ...withStation, selectedTool: 'rail' }, 25, 11, 'rail', null);
  check('普通铁路不能铺进高铁站占地', railOnStation === withStation || railOnStation.grid[11][25].building.type === 'empty');
}

console.log('3) 高铁网络：站间连通、网络隔离与路径规划');
{
  const size = 40;
  let state = makeGrassState(size);
  state.grid = makeGrid(size);
  state = placeLandmark(state, 2, 4, 'grand_rail_terminal');
  state = placeLandmark(state, 24, 4, 'grand_rail_terminal');
  // 高铁站占地 24 格都是 empty/building 标记（保持 placeBuilding 结果）
  // 铺设高铁轨道：x=14..23 at y=5（两端分别与两座站占地相邻）
  for (let x = 14; x <= 23; x++) {
    state = placeBuilding({ ...state, selectedTool: 'hsr' }, x, 5, 'rail', null);
  }
  const grid = state.grid;
  check('高铁站识别：2 座高铁站', findRailStations(grid, size, 'high_speed').length === 2, findRailStations(grid, size, 'high_speed'));
  check('普通铁路网不识别高铁站', findRailStations(grid, size, 'standard').length === 0 && !isRailStationTile(grid, size, 2, 4, 'standard'));
  check('高铁站24 格都算站体占地', isRailStationTile(grid, size, 24, 4, 'high_speed') && isRailStationTile(grid, size, 35, 5, 'high_speed'));
  check('高铁轨道计数正确', countRailTiles(grid, size, 'high_speed') === 10, countRailTiles(grid, size, 'high_speed'));
  check('普通铁路网不把高铁轨道算进去', countRailTiles(grid, size, 'standard') === 0 && !isRailTile(grid, size, 14, 5, 'standard'));
  const conn = getAdjacentRail(grid, size, 14, 5, 'high_speed');
  check('高铁轨道与站体相邻形成连接', conn.west === true || conn.east === true || conn.north === true || conn.south === true, conn);
  const straight = getAdjacentRail(grid, size, 16, 5, 'high_speed');
  check('站间直段仅沿 x 轴连通', straight.north && straight.south && !straight.east && !straight.west, straight);
  const path = findPathOnRails(grid, size, 2, 4, 24, 4, 'high_speed');
  check('高铁站间可规划出路径', !!path && path.length >= 12, path?.length);
  check('普通铁路网找不到这条路径', findPathOnRails(grid, size, 2, 4, 24, 4, 'standard') === null);

  // 仅一座高铁站时不能开行动车组
  const falseSpawn = spawnHighSpeedTrain(grid, size, { current: 0 });
  check('两座站连通时可以生成动车组', falseSpawn !== null);
  if (falseSpawn) {
    check('动车组为 high_speed 类型', falseSpawn.type === 'high_speed');
    check('动车组编组 6–8 节，首尾为流线型头车，含受电弓车', falseSpawn.carriages.length >= HSR_CARRIAGE_COUNTS.min &&
      falseSpawn.carriages.length <= HSR_CARRIAGE_COUNTS.max &&
      falseSpawn.carriages[0].type === 'emu_nose' &&
      falseSpawn.carriages[falseSpawn.carriages.length - 1].type === 'emu_nose' &&
      falseSpawn.carriages.some((c) => c.type === 'emu_pantograph'));
    check('动车组路线起终点在两座车站的站台中央', falseSpawn.route!.length >= 24 &&
      [8,29].includes(falseSpawn.route![0].x) && falseSpawn.route![0].y===5);
    const xs=falseSpawn.carriages.map(car=>car.tileX+(car.direction==='south'?1:-1)*car.progress);
    check('到站时车厢按25.5米间距分布且不折叠', xs.every((x,i)=>!i||Math.abs(Math.abs(x-xs[i-1])*20-25.5)<.01));
    // 逐帧推进：途中停站、抵达终点站后折返循环运营（不再到终点退出）
    let alive = true;
    let sawStation = false;
    let maxRouteIndex = 0;
    let sawTerminalStop = false;
    for (let step = 0; step < 900 && alive; step++) {
      alive = updateTrain(falseSpawn, 0.15, 1, grid, size);
      if (falseSpawn.atStation) {
        sawStation = true;
        if (falseSpawn.routeStops?.some((s) => s.terminal && s.pathIndex === falseSpawn.routeIndex)) sawTerminalStop = true;
      }
      if ((falseSpawn.routeIndex ?? 0) > maxRouteIndex) maxRouteIndex = falseSpawn.routeIndex ?? 0;
    }
    check('动车组在中间/终点站停靠', sawStation);
    check('动车组抵达终点站后折返循环运营（不退出）',
      alive && maxRouteIndex === falseSpawn.route!.length - 1 && sawTerminalStop,
      { alive, maxRouteIndex, routeLen: falseSpawn.route!.length, sawTerminalStop });
  }

  // 普铁列车不会出现在纯高铁网络
  check('纯高铁网络不生成普速列车', spawnTrain(grid, size, { current: 100 }) === null);

  // 高铁轨道不足最少格数时不发车
  let shortState = makeGrassState(size);
  shortState.grid = makeGrid(size);
  shortState = placeLandmark(shortState, 2, 4, 'grand_rail_terminal');
  shortState = placeLandmark(shortState, 16, 4, 'grand_rail_terminal');
  // 两站相邻：(2..13) 与 (16..27)，只有中间 x=14,15 两格
  for (let x = 14; x <= 15; x++) shortState = placeBuilding({ ...shortState, selectedTool: 'hsr' }, x, 5, 'rail', null);
  check('高铁轨道少于最少格数不发车', countRailTiles(shortState.grid, size, 'high_speed') < MIN_HSR_TRACK_TILES &&
    spawnHighSpeedTrain(shortState.grid, size, { current: 0 }) === null);
}

console.log('4) 写实交通层：公交/高铁站进入方式分担');
{
  const size = 24;
  const grid = makeGrid(size);
  for (let x = 0; x < size; x++) { grid[5][x] = makeTile('road'); grid[12][x] = makeTile('road'); }
  for (let y = 0; y < size; y++) { grid[y][0] = makeTile('road'); grid[y][23] = makeTile('road'); }
  // 住宅在西北角，岗位在东南角：长距离通勤（步行/骑行超距，公交与高铁才有竞争力）
  for (let x = 2; x <= 5; x++) {
    grid[4][x] = makeTile('house_small', { building: { population: 60 } });
    grid[13][x + 14] = makeTile('office_high', { building: { jobs: 80 } });
  }
  const state: any = createInitialGameState(50, 'Transit');
  state.gridSize = size;
  state.grid = grid;
  state.stats.population = 240;
  state.stats.jobs = 320;
  state.selectedTool = 'select';
  const cfg = resolveRealismConfig();

  // 无公交/轨道：长距离通勤不该出现 transit
  let cur: any = { ...state, trips: [], roadStates: {} };
  let transitNoBus = 0;
  let generatedNoBus = 0;
  for (let i = 0; i < 8; i++) {
    const clock = computeClock(2026, 1, 7, 32 + i);
    const res = runTrafficLayer(cur, grid, clock, cfg);
    generatedNoBus += res.generatedGroups;
    transitNoBus += res.trips.filter((t: any) => t.mode === 'transit' && t.departTick === clock.tick).length;
    cur = { ...cur, trips: res.trips, roadStates: res.roadStates };
  }
  check('没有公交站/轨道站时不会产生公共交通出行', generatedNoBus > 0 && transitNoBus === 0, { generatedNoBus, transitNoBus });

  // 公交总站 + 4 个站牌（住宅端与岗位端各 2 个，都在 3 格覆盖内）→ 出现 transit 出行
  const gridBus = grid.map((row: any[]) => row.map((t: any) => ({ ...t, building: { ...t.building } })));
  gridBus[6][2] = makeTile('bus_stop');
  gridBus[6][4] = makeTile('bus_stop');
  gridBus[11][16] = makeTile('bus_stop');
  gridBus[11][18] = makeTile('bus_stop');
  gridBus[6][8] = makeTile('bus_terminal');
  gridBus[6][9] = makeTile('empty');
  gridBus[7][8] = makeTile('empty');
  gridBus[7][9] = makeTile('empty');
  check('测试场景自动成线', planBusLines(gridBus, size).length === 1);
  let curBus: any = { ...state, grid: gridBus, trips: [], roadStates: {} };
  let transitWithBus = 0;
  let totalGenerated = 0;
  let busKindSeen = false;
  let arrivedBus = 0;
  for (let i = 0; i < 8; i++) {
    const clock = computeClock(2026, 1, 7, 32 + i);
    const res = runTrafficLayer(curBus, gridBus, clock, cfg);
    totalGenerated += res.generatedGroups;
    const fresh = res.trips.filter((t: any) => t.mode === 'transit' && t.departTick === clock.tick);
    transitWithBus += fresh.length;
    if (fresh.some((t: any) => t.transitKind === 'bus')) busKindSeen = true;
    arrivedBus += res.arrivedByKind.bus;
    curBus = { ...curBus, trips: res.trips, roadStates: res.roadStates };
  }
  check('开通公交线路后覆盖范围内产生公交分担', totalGenerated > 0 && transitWithBus > 0, { generated: totalGenerated, transitWithBus });
  check('公交出行记录制式 transitKind=bus', busKindSeen);
  check('公交到达客流按制式累计', arrivedBus > 0, arrivedBus);

  // 同一条线路约束：把左右两半路网切断后，总站只能串联住宅端站牌成线，
  // 岗位端站牌不在该线路上 → 长距离通勤不能再乘公交
  const gridCut = gridBus.map((row: any[]) => row.map((t: any) => ({ ...t, building: { ...t.building } })));
  for (let x = 10; x <= 13; x++) { gridCut[5][x] = makeTile('grass'); gridCut[12][x] = makeTile('grass'); }
  const cutLines = planBusLines(gridCut, size);
  check('路网切断后仅住宅端站牌成线', cutLines.length === 1 && cutLines[0].stops.every((s: any) => s.x < 10), cutLines.map((l: any) => l.stops));
  let curCut: any = { ...state, grid: gridCut, trips: [], roadStates: {} };
  let transitCut = 0;
  for (let i = 0; i < 8; i++) {
    const clock = computeClock(2026, 1, 7, 32 + i);
    const res = runTrafficLayer(curCut, gridCut, clock, cfg);
    transitCut += res.trips.filter((t: any) => t.mode === 'transit' && t.departTick === clock.tick).length;
    curCut = { ...curCut, trips: res.trips, roadStates: res.roadStates };
  }
  check('起终点不在同一条线路时不能乘公交', transitCut === 0, transitCut);

  // 高铁：住宅旁与岗位旁各一座高铁站（覆盖半径 7 格），长距离出行选择高铁
  const gridHsr = grid.map((row: any[]) => row.map((t: any) => ({ ...t, building: { ...t.building } })));
  gridHsr[1][4] = makeTile('grand_rail_terminal');
  gridHsr[1][5] = makeTile('empty');
  gridHsr[2][4] = makeTile('empty');
  gridHsr[2][5] = makeTile('empty');
  gridHsr[10][17] = makeTile('grand_rail_terminal');
  gridHsr[10][18] = makeTile('empty');
  gridHsr[11][17] = makeTile('empty');
  gridHsr[11][18] = makeTile('empty');
  // 两座高铁站之间铺高铁轨道（同一条线路连通后才可按高铁分担；穿过 y=5 道路处直接改为轨道格）
  const hsrTileAt = () => {
    const t = makeTile('rail');
    t.building.railGrade = 'high_speed';
    return t;
  };
  for (const [tx, ty] of [[5, 3], [6, 3], [6, 4], [6, 5], [6, 6], [6, 7], [6, 8], [6, 9], [6, 10], [6, 11]]) {
    gridHsr[ty][tx] = hsrTileAt();
  }
  for (let tx = 7; tx <= 16; tx++) gridHsr[11][tx] = hsrTileAt();
  let curHsr: any = { ...state, grid: gridHsr, trips: [], roadStates: {} };
  let transitWithHsr = 0;
  let generatedHsr = 0;
  let hsrKindSeen = false;
  let arrivedHsr = 0;
  for (let i = 0; i < 8; i++) {
    const clock = computeClock(2026, 1, 7, 32 + i);
    const res = runTrafficLayer(curHsr, gridHsr, clock, cfg);
    generatedHsr += res.generatedGroups;
    const fresh = res.trips.filter((t: any) => t.mode === 'transit' && t.departTick === clock.tick);
    transitWithHsr += fresh.length;
    if (fresh.some((t: any) => t.transitKind === 'high_speed')) hsrKindSeen = true;
    arrivedHsr += res.arrivedByKind.high_speed;
    curHsr = { ...curHsr, trips: res.trips, roadStates: res.roadStates };
  }
  check('高铁站纳入方式分担（长距离通勤可乘高铁）', generatedHsr > 0 && transitWithHsr > 0, { generated: generatedHsr, transitWithHsr });
  check('高铁出行记录制式 transitKind=high_speed', hsrKindSeen);
  check('高铁到达客流按制式累计', arrivedHsr > 0, arrivedHsr);
  check('tick 时长常量一致（15 分钟/tick）', TICK_MINUTES === 15);

  // 指标与旧存档迁移：分制式客流默认 0，缺失/非法值在迁移时清洗
  const defMetrics = createDefaultMetrics();
  check('默认指标包含分制式客流', defMetrics.transitDailyRidership.bus === 0 &&
    defMetrics.transitDailyRidership.high_speed === 0 && defMetrics.transitDailyRidership.metro === 0);
  const migratedDirty: any = migrateGameState({ grid: [], realismMetrics: { transitDailyRidership: { bus: 12, metro: -5 } } } as any);
  const migratedOld: any = migrateGameState({ grid: [], realismMetrics: {} } as any);
  check('旧存档迁移补齐并清洗客流指标', migratedDirty.realismMetrics.transitDailyRidership.bus === 12 &&
    migratedDirty.realismMetrics.transitDailyRidership.metro === 0 &&
    migratedDirty.realismMetrics.transitDailyRidership.rail === 0 &&
    migratedOld.realismMetrics.transitDailyRidership.bus === 0 &&
    migratedOld.realismMetrics.transitDailyRidership.high_speed === 0);
}

console.log('5) 集装箱港口：临水要求与远洋货船靠泊');
{
  const size = 20;
  const grid = makeGrid(size);
  for (let y = 0; y < size; y++) for (let x = 0; x < 8; x++) grid[y][x] = makeTile('water');
  check('集装箱港口要求临水', requiresWaterAdjacency('container_port' as any));

  let state = makeGrassState(size);
  state.grid = grid;
  const inland = placeLandmark(state, 12, 4, 'container_port');
  check('不临水的集装箱港口无法落位', inland.grid[4][12].building.type !== 'container_port');
  const coastal = placeLandmark(state, 8, 5, 'container_port');
  check('临水的集装箱港口可落位', coastal.grid[5][8].building.type === 'container_port');

  const world = { grid: coastal.grid, gridSize: size, speed: 1 };
  const features = getWaterFeatures(world);
  const port = features.oceanMarinas.find((d: any) => d.type === 'port');
  check('远洋航道识别集装箱港口为靠泊目标', !!port && port.x === 8 && port.y === 5, features.oceanMarinas);
  check('港口不会混入普通游艇码头列表', features.docks.every((d: any) => d.type !== 'port'));
}

console.log('6) 分享码：高铁轨道等级与公交站可还原');
{
  const size = 12;
  let state = makeGrassState(size);
  state = placeBuilding({ ...state, selectedTool: 'hsr' }, 2, 2, 'rail', null);
  state.grid[3][3].building.type = 'road';
  state = placeBuilding({ ...state, selectedTool: 'bus_stop' }, 3, 2, 'bus_stop', null);
  check('公交站临路落位成功（分享码场景）', state.grid[2][3].building.type === 'bus_stop');
  const restored: any = decompressGameState(compressGameState(state));
  check('分享码保留高铁轨道等级', restored?.grid[2][2]?.building.type === 'rail' && restored?.grid[2][2]?.building.railGrade === 'high_speed');
  check('分享码保留普通轨道为普铁', (() => {
    let s2 = placeBuilding({ ...state, selectedTool: 'rail' }, 5, 2, 'rail', null);
    const r2: any = decompressGameState(compressGameState(s2));
    return r2?.grid[2][5]?.building.type === 'rail' && !r2?.grid[2][5]?.building.railGrade;
  })());
  check('分享码保留公交站建筑', restored?.grid[2][3]?.building.type === 'bus_stop');
}

console.log('7) 高铁高架桥：跨水拖拽生成带桥墩的高架桥');
{
  const size = 16;
  let state = makeGrassState(size);
  // 水域 x=5..7, y=4..6（y=5 处横跨 3 格）
  for (let y = 4; y <= 6; y++) for (let x = 5; x <= 7; x++) state.grid[y][x] = makeTile('water');
  // 两岸铺高铁轨道
  for (const x of [3, 4, 8, 9]) {
    state = placeBuilding({ ...state, selectedTool: 'hsr' }, x, 5, 'rail', null);
  }
  const onWater = placeBuilding({ ...state, selectedTool: 'hsr' }, 6, 5, 'rail', null);
  check('高铁不能直接铺在水面上（需拖拽跨水架桥）', onWater.grid[5][6].building.type === 'water');

  const pathTiles: { x: number; y: number }[] = [];
  for (let x = 3; x <= 9; x++) pathTiles.push({ x, y: 5 });
  const bridged = createBridgesOnPath(state, pathTiles, 'hsr');
  const mid = bridged.grid[5][6].building;
  check('高铁跨水自动生成 3 格高铁高架桥',
    bridged.grid[5][5].building.type === 'bridge' && bridged.grid[5][6].building.type === 'bridge' &&
    bridged.grid[5][7].building.type === 'bridge' && bridged.grid[5][5].building.bridgeTrackType === 'hsr' &&
    mid.bridgeTrackType === 'hsr' && mid.bridgeOrientation === 'ns' && mid.bridgeSpan === 3,
    { mid: mid.type, track: mid.bridgeTrackType, o: mid.bridgeOrientation, span: mid.bridgeSpan });

  const g = bridged.grid;
  check('高铁网络识别高铁高架桥', isRailTile(g, size, 6, 5, 'high_speed') && isHighSpeedViaductTile(g[5][6]));
  check('普通铁路网不把高铁高架桥当作铁路', !isRailTile(g, size, 6, 5, 'standard') && !isHighSpeedViaductTile(g[5][3]));
  check('高铁轨道计数含高架桥', countRailTiles(g, size, 'high_speed') === 7, countRailTiles(g, size, 'high_speed'));
  const viaductPath = findPathOnRails(g, size, 3, 5, 9, 5, 'high_speed');
  check('高铁路径可经高架桥跨水连通', !!viaductPath && viaductPath.some((p) => p.x === 6 && p.y === 5), viaductPath?.length);

  // 两座高铁站经高架桥连通 → 可开行动车组
  let stState = makeGrassState(36);
  for (let y = 4; y <= 6; y++) for (let x = 15; x <= 17; x++) stState.grid[y][x] = makeTile('water');
  stState = placeLandmark(stState, 1, 4, 'grand_rail_terminal');
  stState = placeLandmark(stState, 20, 4, 'grand_rail_terminal');
  for (const x of [13, 14, 18, 19]) stState = placeBuilding({ ...stState, selectedTool: 'hsr' }, x, 5, 'rail', null);
  stState = createBridgesOnPath(stState, pathTiles.map(p=>({...p,x:p.x+10})), 'hsr');
  const overViaduct = spawnHighSpeedTrain(stState.grid, 36, { current: 0 });
  check('两座高铁站经高架桥连接后可开行动车组',
    !!overViaduct && (overViaduct.route ?? []).some((p) => p.x === 16 && p.y === 5) &&
    isRailTile(stState.grid, 36, 16, 5, 'high_speed'), overViaduct?.route?.length);

  // 普通铁路跨水仍生成普铁桥
  let classicState = makeGrassState(size);
  for (let y = 4; y <= 6; y++) for (let x = 5; x <= 7; x++) classicState.grid[y][x] = makeTile('water');
  for (const x of [3, 4, 8, 9]) classicState.grid[5][x] = makeTile('rail');
  const classicBridged = createBridgesOnPath(classicState, pathTiles, 'rail');
  check('普通铁路跨水生成普铁桥（非高铁桥）',
    classicBridged.grid[5][6].building.type === 'bridge' && classicBridged.grid[5][6].building.bridgeTrackType === 'rail');

  // 高铁高架桥只对接高铁轨道，不接普铁
  let mixed = makeGrassState(size);
  for (let y = 4; y <= 6; y++) for (let x = 5; x <= 7; x++) mixed.grid[y][x] = makeTile('water');
  for (const x of [3, 4]) mixed.grid[5][x] = makeTile('rail');
  for (const x of [8, 9]) mixed.grid[5][x] = makeTile('rail', { building: { railGrade: 'high_speed' } });
  const mixedBridged = createBridgesOnPath(mixed, pathTiles, 'hsr');
  check('高铁高架桥不接普铁轨道（网络隔离）', mixedBridged.grid[5][6].building.type === 'water');

  // 分享码保留高铁高架桥类型
  const restored: any = decompressGameState(compressGameState(bridged));
  check('分享码保留高铁高架桥类型', restored?.grid[5][6]?.building.type === 'bridge' && restored?.grid[5][6]?.building.bridgeTrackType === 'hsr');
}

console.log('8) 综合换乘枢纽：总站 + 轨道站同台换乘与联程分担');
{
  const size = 24;
  const makeBaseGrid = () => {
    const grid = makeGrid(size);
    for (let x = 0; x < size; x++) { grid[5][x] = makeTile('road'); grid[12][x] = makeTile('road'); }
    for (let y = 0; y < size; y++) { grid[y][0] = makeTile('road'); grid[y][23] = makeTile('road'); }
    for (let x = 2; x <= 5; x++) {
      grid[4][x] = makeTile('house_small', { building: { population: 60 } });
      grid[13][x + 14] = makeTile('office_high', { building: { jobs: 80 } });
    }
    // 公交总站 + 住宅端 2 个站牌（线路只覆盖住宅端）
    grid[6][8] = makeTile('bus_terminal');
    grid[6][9] = makeTile('empty');
    grid[7][8] = makeTile('empty');
    grid[7][9] = makeTile('empty');
    grid[6][2] = makeTile('bus_stop');
    grid[6][4] = makeTile('bus_stop');
    return grid;
  };
  const addStation = (grid: any[], sx: number, sy: number) => {
    const copy = grid.map((row: any[]) => row.map((t: any) => ({ ...t, building: { ...t.building } })));
    copy[sy][sx] = makeTile('grand_rail_terminal');
    copy[sy][sx + 1] = makeTile('empty');
    copy[sy + 1][sx] = makeTile('empty');
    copy[sy + 1][sx + 1] = makeTile('empty');
    return copy;
  };
  const baseState: any = createInitialGameState(50, 'Interchange');
  baseState.gridSize = size;
  baseState.grid = makeBaseGrid();
  baseState.stats.population = 240;
  baseState.stats.jobs = 320;
  baseState.selectedTool = 'select';
  const cfg = resolveRealismConfig();
  const runTicks = (grid: any[]) => {
    let cur: any = { ...baseState, grid, trips: [], roadStates: {} };
    let transit = 0;
    let generated = 0;
    let kindSeen = false;
    for (let i = 0; i < 8; i++) {
      const clock = computeClock(2026, 1, 7, 32 + i);
      const res = runTrafficLayer(cur, grid, clock, cfg);
      generated += res.generatedGroups;
      const fresh = res.trips.filter((t: any) => t.mode === 'transit' && t.departTick === clock.tick);
      transit += fresh.length;
      if (fresh.some((t: any) => t.transitKind === 'high_speed')) kindSeen = true;
      cur = { ...cur, trips: res.trips, roadStates: res.roadStates };
    }
    return { transit, generated, kindSeen };
  };

  // 无枢纽：公交只覆盖住宅端 + 高铁站只在岗位端 → 不产生公共交通出行
  const gridNoHub = addStation(makeBaseGrid(), 17, 10);
  check('远离公交总站的高铁站不组成枢纽', findInterchangeHubs(gridNoHub, size).length === 0);
  const noHubRes = runTicks(gridNoHub);
  check('没有枢纽时无法公交+高铁联程', noHubRes.generated > 0 && noHubRes.transit === 0, noHubRes);

  // 有枢纽：岗位端高铁站 + 紧邻公交总站的高铁站（间距 ≤2 格）→ 组成枢纽，出现公交 → 高铁联程出行
  const gridHub = addStation(addStation(makeBaseGrid(), 17, 10), 10, 6);
  // 两座高铁站之间铺高铁轨道，形成同一条高铁线路（枢纽站与岗位端站连通，联程才成立）
  for (const [tx, ty] of [[12, 7], [13, 7], [14, 7], [15, 7], [16, 7], [16, 8], [16, 9], [16, 10]]) {
    const t = makeTile('rail');
    t.building.railGrade = 'high_speed';
    gridHub[ty][tx] = t;
  }
  const hubs = findInterchangeHubs(gridHub, size);
  check('总站紧邻高铁站自动组成 1 座换乘枢纽',
    hubs.length === 1 && hubs[0].depot.x === 8 && hubs[0].depot.y === 6 &&
    hubs[0].stations.length === 1 && hubs[0].stations[0].kind === 'high_speed' &&
    hubs[0].lineIds.length === 1 && INTERCHANGE_MAX_GAP === 2,
    hubs);
  check('枢纽额外提供可达性锚点', collectAccessibilityAnchors(gridHub, size).some((a) => a.x === 10 && a.y === 6 && a.weight === 12));
  const hubRes = runTicks(gridHub);
  check('换乘枢纽带来公交+高铁联程分担', hubRes.generated > 0 && hubRes.transit > 0 && hubRes.kindSeen, hubRes);

  // 总站紧邻但未成线（无站牌）→ 不组成枢纽
  const gridNoLine = makeBaseGrid();
  gridNoLine[6][2] = makeTile('grass');
  gridNoLine[6][4] = makeTile('grass');
  const gridNoLineStation = addStation(gridNoLine, 10, 6);
  check('未开通公交线路的车场不计入枢纽', planBusLines(gridNoLineStation, size).length === 0 && findInterchangeHubs(gridNoLineStation, size).length === 0);
}

console.log('9) 三维列车跟随与高架分层');
{
  // 同一走廊下方有地铁，上方有高铁。用场景的可选车厢校验地表和高架。
  const grid = makeGrid(12);
  const path = [2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3].map(x => ({ x, y: 6 }));
  for (const { x, y } of path) {
    grid[y][x].hasSubway = true;
    grid[y][x].building = { ...grid[y][x].building, type: 'rail', railGrade: 'high_speed' };
  }
  grid[6][3].heightLevel = 1;
  const line = {
    id: 1, name: '测试线', path, length: path.length, loop: false, color: '#0ea5e9',
    stops: [{ pathIndex: 0, stationX: 2, stationY: 6, terminal: true }],
  };
  const ids = { current: 1 };
  const metro = spawnTrainOnLine({ ...line, kind: 'metro' }, ids);
  const hsr = spawnTrainOnLine({ ...line, kind: 'high_speed' }, ids);
  const actor = { kind: 'train' as const, id: metro.id, entity: metro };
  const actors = [actor, { kind: 'train' as const, id: hsr.id, entity: hsr }];
  const models = createActors3D();
  models.update(actors, grid, undefined, 0, null);
  const surfaceCars = models.visibleActors;
  check('地面高铁所有车厢可选，地下车厢不可点击',
    surfaceCars.length === hsr.carriages.length && surfaceCars.every(m => m.actor.id === hsr.id));
  const heights = surfaceCars.map(m => m.pose.lift);
  metro.stationWaitTimer = 0;
  updateTrain(metro, 0.5, 1, grid, grid.length);
  check('隐藏时地铁继续运行，仍有跟随坐标', worldPoint(actor)!.x > 2);
  for (const { x, y } of path) {
    grid[y][x].building.type = 'grass';
    grid[y][x].elevated = { type: 'rail', railGrade: 'high_speed' };
  }
  models.update(actors, grid, undefined, 0, null);
  check('高架高铁车厢随桥面抬升，地下列车仍不可点击',
    models.visibleActors.length === hsr.carriages.length &&
    models.visibleActors.every((m, i) => m.actor.id === hsr.id && m.pose.lift > heights[i]));
  disposeGroup(models.group);
}

console.log(`\n结果：${pass} 通过，${fail} 失败`);
if (fail > 0) process.exit(1);
