import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StockPanel } from '@/components/game/panels/StockPanel';
import { createPedestrian, handleArrivalAtDestination, updatePedestrianState } from '@/components/game/pedestrianSystem';
import { buildCityIndex } from '@/components/game/cityLife/cityIndex';
import { getShopInventory, isRetail, purchase, SKU, stockRatio, stockStatus, undoInventory, type Checkout, type SkuId } from '@/games/isocity/inventory';
import { resizeCityData } from '@/games/isocity/resizeCityData';
import { migrateGameState } from '@/games/isocity/realism/state';
import { createCitySaveFile, readCitySaveFile } from '@/lib/citySaveFile';
import { bulldozeTile, createInitialGameState, getBuildingSize, simulateTick } from '@/lib/simulation';
import { BUILDING_STATS, type BuildingType, type GameState } from '@/types/game';

const x = 24, y = 14;
const key = `${x},${y}`;
function town() {
  const state = createInitialGameState(32, '沿河镇', 'plain', 16);
  state.disastersEnabled = false;
  state.tick = 20;
  for (const tile of state.grid.flat()) {
    tile.building.type = 'grass';
    tile.building.constructionProgress = 100;
    tile.heightLevel = 0;
  }
  for (let i = 3; i <= x; i++) state.grid[y + 1][i].building.type = 'road';
  state.grid[y][x].building.type = 'shop_small';
  state.grid[y][3].building.type = 'warehouse';
  return state;
}
function store(state: GameState) {
  const shop = getShopInventory(state, x, y);
  assert.ok(shop);
  return shop;
}
function buy(state: GameState, sku: SkuId) {
  const result = purchase(state, { x, y, sku, customerId: '顾客' });
  state.inventory = result.inventory;
  return result.receipt;
}
function emptyTown() {
  const state = town();
  for (const { sku, quantity } of store(state).items) {
    for (let i = 0; i < quantity; i++) assert.ok(buy(state, sku));
  }
  return state;
}

async function verify() {
  const state = town();
  const original = store(state);
  assert.ok(stockRatio(original) > 0 && stockRatio(original) < 1);
  assert.equal(getShopInventory(state, 3, y), null);
  const old = await readCitySaveFile(JSON.stringify(state));
  assert.deepEqual(old.inventory?.shops[key], original);
  const catalog = town();
  catalog.grid[1][3].building.type = 'shop_small'; // (3*31+17) % 12 = 2
  catalog.grid[3][3].building.type = 'bubble_cafe';
  catalog.grid[5][4].building.type = 'surf_shop';
  assert.ok(getShopInventory(catalog, 3, 1)?.items.every(i => SKU[i.sku].category === '图书'));
  assert.ok(getShopInventory(catalog, 3, 3)?.items.some(i => i.sku === 'coffee'));
  assert.ok(getShopInventory(catalog, 4, 5)?.items.some(i => i.sku === 'board'));

  const stats = structuredClone(state.stats);
  const bread = original.items.find(i => i.sku === 'bread')!;
  const fruit = original.items.find(i => i.sku === 'fruit')!;
  for (let i = 0; i < bread.quantity; i++) assert.equal(buy(state, 'bread')?.sku, 'bread');
  const snapshot = store(state);
  assert.equal(buy(state, 'bread')?.sku, 'fruit');
  assert.equal(snapshot.sold, bread.quantity, '新交易不得修改上个游戏快照');
  assert.equal(store(state).substitutions, 1);
  assert.equal(store(state).revenue, bread.quantity * SKU.bread.price + SKU.fruit.price);
  assert.equal(store(state).costOfGoods, bread.quantity * SKU.bread.cost + SKU.fruit.cost);
  for (let i = 1; i < fruit.quantity; i++) assert.ok(buy(state, 'fruit'));
  assert.equal(buy(state, 'bread'), null, '食品售罄后不会以饮品代替');
  assert.equal(store(state).lostSales, 1);
  assert.deepEqual(stats, state.stats);
  state.speed = 0;
  const paused = state.inventory;
  assert.equal(buy(state, 'milk'), null);
  assert.equal(state.inventory, paused);
  console.log('✓ 旧存档、专卖商品、初始库存、同类替换、缺货、销售成本和暂停');

  const checkoutTown = town();
  let calls = 0;
  const checkout: Checkout = request => {
    calls++;
    const result = purchase(checkoutTown, request);
    checkoutTown.inventory = result.inventory;
    return result.receipt;
  };
  function visit(id: number, dining = false) {
    const p = createPedestrian(id, 4, y, x, y, 'commercial', [{ x, y: y + 1 }], 0, 'south');
    p.journey = { mode: 'bus', purpose: 'shop', leg: 'outbound', walkTo: 'dest', pocketed: true };
    p.state = 'entering_building';
    p.activity = dining ? 'dining' : 'shopping';
    p.activityDuration = 10;
    const frame = (dt: number, speed = 1) =>
      updatePedestrianState(p, dt, speed, checkoutTown.grid, checkoutTown.gridSize, [p], 'clear', undefined, checkout);
    frame(2);
    assert.ok(p.requestedSku);
    frame(7.2);
    frame(10, 0);
    assert.equal(p.receipt, undefined);
    frame(.2);
    frame(1);
    frame(3);
    frame(4);
    return p;
  }
  const customer = visit(9);
  assert.equal(calls, 1);
  assert.equal(customer.hasBag, true);
  assert.equal(store(checkoutTown).sold, 1);
  checkoutTown.inventory = emptyTown().inventory;
  const disappointed = visit(10);
  assert.equal(calls, 2);
  assert.equal(disappointed.receipt, null);
  assert.equal(disappointed.hasBag, false);
  assert.equal(stockStatus(store(checkoutTown)), 'soldOut');
  checkoutTown.grid[y][x].building.type = 'corner_bistro';
  assert.ok(visit(11, true).receipt);
  assert.equal(calls, 3);
  assert.equal(store(checkoutTown).sold, 1);
  console.log('✓ 顾客过柜台只结账一次，售罄不带袋，餐厅就餐也记账');

  const retail = (Object.keys(BUILDING_STATS) as BuildingType[]).filter(isRetail);
  assert.ok(retail.includes('grand_department_store') && retail.includes('kiosk_souvenir'));
  for (const type of retail) {
    const city = town();
    const { height } = getBuildingSize(type);
    const sy = y + 1 - height;
    city.grid[y][x].building.type = 'grass';
    Object.assign(city.grid[sy][x].building, { type, jobs: BUILDING_STATS[type].maxJobs, powered: true });
    const idx = buildCityIndex({ grid: city.grid, gridSize: city.gridSize, version: 1, buildBus: false });
    const site = idx.shops.find(s => s.type === type);
    assert.ok(site?.door, `${type} 缺少可步行抵达的购物目的地`);
    for (const purpose of ['work', 'shop'] as const) {
      const p = createPedestrian(3, 5, y, x, sy, 'commercial', [site.door], 0, 'south');
      p.journey = { mode: 'car', purpose, leg: 'outbound', walkTo: 'dest', pocketed: true };
      p.maxAge = 600;
      handleArrivalAtDestination(p, city.grid, city.gridSize);
      const frame = (dt: number) => updatePedestrianState(p, dt, 1, city.grid, city.gridSize,
        [p], 'clear', undefined, request => {
          const result = purchase(city, request);
          city.inventory = result.inventory;
          return result.receipt;
        });
      while (p.state === 'approaching_shop' || p.state === 'entering_building') frame(1);
      assert.equal(p.state, 'inside_building', type);
      frame(p.activityDuration * .8);
      assert.equal(getShopInventory(city, x, sy)?.sold, purpose === 'shop' ? 1 : 0, type);
    }
  }
  console.log(`✓ ${retail.length} 类店铺均可到访，顾客结账而员工不消费`);

  const empty = emptyTown();
  assert.equal(stockRatio(store(empty)), 0);
  const pending = simulateTick(empty);
  const order = store(pending).order;
  assert.ok(order);
  assert.equal(order.sourceType, 'warehouse');
  const truck = pending.trips.find(t => t.id === order.tripId);
  assert.ok(truck?.freight && truck.path && truck.path.length > 10);
  assert.equal(store(pending).purchaseCost, 0);
  assert.equal(stockRatio(store(pending)), 0);
  assert.ok(pending.roadStates['3,15'].flow > 0);

  const panel = renderToStaticMarkup(createElement(StockPanel, { state: pending, x, y }));
  for (const text of ['全部售罄', '全麦面包', '仓库发货', '在途', '补货支出', '毛利']) assert.ok(panel.includes(text));
  assert.match(panel, /<details[^>]* open=""/);
  assert.doesNotMatch(renderToStaticMarkup(createElement(StockPanel, { state, x, y, compact: true })), /<details[^>]* open=""/);
  assert.equal(renderToStaticMarkup(createElement(StockPanel, { state, x: 3, y })), '');
  console.log('✓ 桌面及手机库存面板、发货详情、非零售地块隐藏');

  const loaded = await readCitySaveFile(await createCitySaveFile(pending));
  assert.deepEqual(loaded.inventory, pending.inventory);
  const enlarged = { ...loaded, ...resizeCityData(loaded, 62), gridSize: 62 };
  assert.equal(enlarged.inventory?.shops['39,29'].order?.sourceX, 18);
  assert.deepEqual(resizeCityData(enlarged, 32).inventory, loaded.inventory);
  let live = loaded;
  for (let i = 0; i < 32 && store(live).order; i++) live = simulateTick(live);
  const delivered = store(live);
  assert.equal(delivered.order, undefined);
  assert.equal(stockRatio(delivered), 1);
  assert.equal(delivered.lastDeliveryTick, live.tick);
  assert.equal(delivered.purchaseCost, order.lines.reduce((cost, l) => cost + SKU[l.sku].cost * l.quantity, 0));
  for (let i = 0; i < 30; i++) live = simulateTick(live);
  assert.equal(store(live).purchaseCost, delivered.purchaseCost, '返程不可再次入库');
  console.log('✓ 道路货运、在途存档、扩缩城、到货和返程');

  const severed = simulateTick(bulldozeTile(pending, 15, y + 1));
  assert.equal(stockRatio(store(severed)), 0);
  assert.equal(store(severed).order, undefined);
  assert.equal(store(severed).purchaseCost, 0);
  assert.equal(store(bulldozeTile(pending, 3, y)).order, undefined);
  const removed = bulldozeTile(pending, x, y);
  assert.equal(removed.inventory?.shops[key], undefined);
  assert.ok(!removed.trips.some(t => t.id === order.tripId));
  const undo = undoInventory(removed.inventory, pending.inventory, pending.grid);
  assert.equal(undo?.shops[key].order, undefined);
  assert.equal(undo?.shops[key].sold, store(pending).sold);
  assert.equal(stockRatio(undo!.shops[key]), 0);
  const orphan = structuredClone(pending);
  orphan.trips = [];
  orphan.inventory!.shops[key].items[0].quantity = -999;
  orphan.inventory!.shops[key].items[1].quantity = 9999;
  const cleaned = store(migrateGameState(orphan));
  assert.equal(cleaned.order, undefined);
  assert.equal(cleaned.items[0].quantity, 0);
  assert.equal(cleaned.items[1].quantity, cleaned.items[1].capacity);
  const isolated = emptyTown();
  isolated.grid[y][3].building.type = 'grass';
  assert.equal(store(simulateTick(isolated)).order, undefined);
  for (let i = 0; i < 3; i++) isolated.grid[y + 1][i].building.type = 'road';
  assert.equal(store(simulateTick(isolated)).order?.sourceType, 'import');
  isolated.tick = 0;
  assert.equal(store(simulateTick(isolated)).order, undefined);
  console.log('✓ 断路、拆店、仓库撤销、异常库存、城外进口与夜间节流');
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
