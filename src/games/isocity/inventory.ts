import { buildingTiles, siteTile } from '@/games/isocity/freeBuildings';
import type { Building, BuildingType, GameState, Tile } from '@/types/game';
import type { TileCoord, Trip } from './types/realism';
import { appearanceCell } from '@/components/game/buildingSprite';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { isCarRoadType } from '@/lib/roadTypes';

/** 成本和售价均为整数。商家流水独立于已结算的城市税收。 */
export const SKU = {
  bread: { name: '全麦面包', category: '食品', cost: 3, price: 6 },
  fruit: { name: '鲜果盒', category: '食品', cost: 5, price: 9 },
  vegetables: { name: '时令蔬菜', category: '食品', cost: 3, price: 5 },
  milk: { name: '鲜奶', category: '饮品', cost: 4, price: 7 },
  juice: { name: '橙汁', category: '饮品', cost: 4, price: 8 },
  coffee: { name: '拿铁', category: '饮品', cost: 6, price: 15 },
  lemonade: { name: '柠檬水', category: '饮品', cost: 2, price: 6 },
  cake: { name: '芝士蛋糕', category: '甜品', cost: 7, price: 16 },
  icecream: { name: '冰淇淋', category: '甜品', cost: 4, price: 10 },
  burger: { name: '牛肉汉堡', category: '简餐', cost: 9, price: 20 },
  taco: { name: '玉米卷', category: '简餐', cost: 6, price: 15 },
  sushi: { name: '寿司拼盘', category: '简餐', cost: 14, price: 30 },
  fries: { name: '海盐薯条', category: '简餐', cost: 4, price: 10 },
  corn_dog: { name: '脆皮热狗', category: '简餐', cost: 5, price: 12 },
  cotton_candy: { name: '草莓棉花糖', category: '甜品', cost: 2, price: 8 },
  churros: { name: '肉桂油条', category: '甜品', cost: 4, price: 11 },
  funnel_cake: { name: '糖霜花饼', category: '甜品', cost: 6, price: 14 },
  smoothie: { name: '芒果果昔', category: '饮品', cost: 7, price: 16 },
  slush: { name: '蓝莓冰沙', category: '饮品', cost: 4, price: 12 },
  fried_dough: { name: '炸面点', category: '简餐', cost: 4, price: 10 },
  candy: { name: '水果软糖', category: '甜品', cost: 3, price: 9 },
  gyro: { name: '烤肉卷', category: '简餐', cost: 8, price: 19 },
  crepe: { name: '草莓可丽饼', category: '甜品', cost: 5, price: 13 },
  waffle: { name: '蜂蜜华夫饼', category: '甜品', cost: 6, price: 15 },
  ticket: { name: '普通门票', category: '票券', cost: 2, price: 35 },
  pasta: { name: '番茄意面', category: '简餐', cost: 11, price: 26 },
  tissues: { name: '抽纸', category: '日用', cost: 3, price: 5 },
  soap: { name: '洗手皂', category: '日用', cost: 4, price: 7 },
  novel: { name: '小说', category: '图书', cost: 16, price: 28 },
  comic: { name: '漫画', category: '图书', cost: 9, price: 18 },
  atlas: { name: '城市图鉴', category: '图书', cost: 21, price: 39 },
  shirt: { name: '纯棉短袖', category: '服饰', cost: 23, price: 49 },
  hat: { name: '遮阳帽', category: '服饰', cost: 12, price: 32 },
  board: { name: '冲浪板', category: '运动', cost: 140, price: 249 },
  float: { name: '泳圈', category: '运动', cost: 16, price: 30 },
  postcard: { name: '城市明信片', category: '纪念品', cost: 2, price: 5 },
  magnet: { name: '冰箱贴', category: '纪念品', cost: 4, price: 12 },
  popcorn: { name: '爆米花', category: '食品', cost: 5, price: 14 },
} as const;

export type SkuId = keyof typeof SKU;
const supermarket = ['bread', 'fruit', 'milk', 'juice', 'tissues', 'soap'] as const;
const department = [...supermarket, 'shirt', 'hat', 'comic', 'novel'] as const;
const ranges = {
  shop_small: [8, ['bread', 'fruit', 'milk', 'juice']],
  bookshop: [8, ['novel', 'comic', 'atlas']],
  shop_medium: [12, supermarket],
  farmers_market: [12, ['fruit', 'vegetables', 'milk']],
  surf_shop: [6, ['board', 'float', 'hat', 'shirt']],
  neighborhood_mall: [16, department],
  grand_department_store: [24, department],
  mall: [24, department],
  corner_bistro: [10, ['pasta', 'burger', 'juice', 'coffee']],
  retro_diner: [10, ['burger', 'taco', 'lemonade', 'juice']],
  bubble_cafe: [10, ['coffee', 'juice', 'cake', 'icecream']],
  retro_cinema: [10, ['popcorn', 'juice', 'lemonade']],
  food_icecream: [8, ['icecream']],
  food_coffee: [8, ['coffee', 'cake']],
  food_lemonade: [8, ['lemonade']],
  food_taco: [8, ['taco']],
  food_sushi: [8, ['sushi']],
  food_tropical: [8, ['fruit', 'juice']],
  food_burger: [8, ['burger']],
  food_fries: [8, ['fries']],
  food_corn_dog: [8, ['corn_dog']],
  food_cotton_candy: [8, ['cotton_candy']],
  food_churros: [8, ['churros']],
  food_funnel_cake: [8, ['funnel_cake']],
  food_smoothie: [8, ['smoothie']],
  food_slush: [8, ['slush']],
  food_fried_dough: [8, ['fried_dough']],
  food_candy: [8, ['candy']],
  food_gyro: [8, ['gyro']],
  food_crepe: [8, ['crepe']],
  food_waffle: [8, ['waffle']],
  kiosk_ticket: [24, ['ticket']],
  kiosk_souvenir: [6, ['magnet', 'postcard']],
} as const satisfies Partial<Record<BuildingType | 'bookshop', readonly [number, readonly SkuId[]]>>;

type Range = keyof typeof ranges;
export type RetailType = Exclude<Range, 'bookshop'>;
const retailTypes = new Set(Object.keys(ranges).filter(type => type !== 'bookshop'));
export function isRetail(type: BuildingType): type is RetailType {
  return retailTypes.has(type);
}

const suppliers = ['warehouse', 'logistics_center', 'factory_small', 'factory_medium', 'factory_large', 'container_port'] as const;
const supplierTypes = new Set<string>(suppliers);
type SupplierType = typeof suppliers[number] | 'import';
export interface Supplier extends TileCoord { sourceType: SupplierType }
export function supplierAt(tile: Tile, x: number, y: number, size: number): Supplier | null {
  const type = tile.building.type;
  if (supplierTypes.has(type)) return { x, y, sourceType: type as SupplierType };
  if ((x === 0 || y === 0 || x === size - 1 || y === size - 1) && isCarRoadType(type)) {
    return { x, y, sourceType: 'import' };
  }
  return null;
}

interface Line { sku: SkuId; quantity: number }
export interface PurchaseOrder {
  sourceX: number;
  sourceY: number;
  sourceType: SupplierType;
  tripId: number;
  departTick: number;
  lines: Line[];
}
export interface ShopInventory {
  x: number;
  y: number;
  type: RetailType;
  range: Range;
  items: (Line & { capacity: number; sold: number })[];
  order?: PurchaseOrder;
  sold: number;
  lostSales: number;
  substitutions: number;
  revenue: number;
  costOfGoods: number;
  purchaseCost: number;
  lastSaleTick?: number;
  lastDeliveryTick?: number;
}
export interface RetailInventory { shops: Record<string, ShopInventory> }
type StoreState = Pick<GameState, 'grid' | 'inventory'>;
export interface PurchaseRequest extends TileCoord { customerId: string; sku?: SkuId }
export interface Receipt { requestedSku: SkuId; sku: SkuId; price: number; substituted: boolean; tick: number }
export type Checkout = (request: PurchaseRequest) => Receipt | null;

// 与默认商铺外观使用相同的图集选取规则。换主题时不把旧商品直接改名出售。
function rangeAt(b: Building, x: number, y: number): Range | null {
  if (!isRetail(b.type) || (b.constructionProgress ?? 100) < 100) return null;
  if (b.type === 'shop_small' && (!b.style || b.style === 'sprites4')) {
    if (b.freeLot) [x, y] = appearanceCell(b.freeLot);
    const variants = getDefaultBuildingStylePack().shopsVariants?.shop_small;
    if (variants?.length) {
      const cell = variants[(x * 31 + y * 17) % (1 + variants.length) - 1];
      if (cell?.row === 0 && cell.col === 1) return 'bookshop';
    }
  }
  return b.type;
}

function open(b: Building) {
  return !b.abandoned && !b.onFire && (b.constructionProgress ?? 100) >= 100;
}

export function getShopInventory({ grid, inventory }: StoreState, x: number, y: number): ShopInventory | null {
  const b = siteTile(grid, x, y)?.building;
  if (!b || !isRetail(b.type)) return null;
  const range = rangeAt(b, x, y);
  if (!range) return null;
  const old = inventory?.shops[`${x},${y}`];
  if (old?.range === range) return old;
  const [capacity, skus] = ranges[range];
  const items = skus.map((sku, index) => ({
    sku, capacity, sold: 0, quantity: Math.ceil(capacity * (0.55 + ((x + 3 * y + index) % 4) * 0.1)),
  }));
  return {
    x, y, type: b.type, range, items, sold: 0, lostSales: 0, substitutions: 0,
    revenue: 0, costOfGoods: 0, purchaseCost: 0,
  };
}

export function stockRatio(shop: ShopInventory): number {
  let total = 0, capacity = 0;
  for (const item of shop.items) { total += item.quantity; capacity += item.capacity; }
  return capacity ? total / capacity : 0;
}

export const REORDER_LEVEL = 0.4;
export function isDeliveryHour(hour: number) {
  return (hour >= 5 && hour < 11) || (hour >= 13 && hour < 17);
}

export function stockStatus(shop: ShopInventory) {
  if (shop.items.every(item => !item.quantity)) return 'soldOut';
  if (shop.order) return 'inTransit';
  return shop.items.some(item => item.quantity <= item.capacity * REORDER_LEVEL) ? 'reorder' : 'available';
}

/** 进店时选品，结账时才核实存量。并发购买最后一件只能成功一次。 */
export function requestedSku(grid: Tile[][], { x, y, customerId }: PurchaseRequest): SkuId | undefined {
  const b = siteTile(grid, x, y)?.building;
  const range = b && rangeAt(b, x, y);
  if (!range) return undefined;
  const skus = ranges[range][1];
  let hash = Math.round(x) * 31 + Math.round(y);
  for (let i = 0; i < customerId.length; i++) hash = (Math.imul(hash, 31) + customerId.charCodeAt(i)) >>> 0;
  return skus[hash % skus.length];
}

export function purchase(state: StoreState & Pick<GameState, 'speed' | 'tick'>, request: PurchaseRequest) {
  const { x, y } = request;
  const shop = getShopInventory(state, x, y);
  const desired = request.sku ?? requestedSku(state.grid, request);
  const result: { inventory: RetailInventory | undefined; receipt: Receipt | null } = {
    inventory: state.inventory, receipt: null,
  };
  if (state.speed === 0 || !shop || !desired || !open(siteTile(state.grid, x, y)!.building)) return result;
  const preferred = shop.items.find(item => item.sku === desired);
  if (!preferred) return result;
  const chosen = preferred.quantity > 0 ? preferred : shop.items.find(item =>
    item.quantity > 0 && SKU[item.sku].category === SKU[desired].category);
  const updated = { ...shop };
  if (chosen) {
    const { sku } = chosen;
    const { cost, price } = SKU[sku];
    updated.items = shop.items.map(item => item === chosen
      ? { ...item, quantity: item.quantity - 1, sold: item.sold + 1 } : item);
    updated.revenue += price;
    updated.costOfGoods += cost;
    updated.sold++;
    if (sku !== desired) updated.substitutions++;
    updated.lastSaleTick = state.tick;
    result.receipt = { sku, price, requestedSku: desired, substituted: sku !== desired, tick: state.tick };
  } else {
    updated.lostSales++;
  }
  result.inventory = { shops: { ...state.inventory?.shops, [`${x},${y}`]: updated } };
  return result;
}

function matches(t: Trip | undefined, shop: ShopInventory, order: PurchaseOrder) {
  return !!t?.freight && t.mode === 'car' && t.destType === 'freight' && t.departTick === order.departTick
    && t.originX === order.sourceX && t.originY === order.sourceY && t.destX === shop.x && t.destY === shop.y;
}

function sourceExists(grid: Tile[][], order: PurchaseOrder) {
  const b = siteTile(grid, order.sourceX, order.sourceY)?.building;
  return !!b && (order.sourceType === 'import'
    ? isCarRoadType(b.type) : b.type === order.sourceType && open(b));
}

function receive(shop: ShopInventory, order: PurchaseOrder, tick: number) {
  let purchaseCost = shop.purchaseCost;
  const items = shop.items.map(item => {
    const line = order.lines.find(l => l.sku === item.sku);
    if (!line) return item;
    const quantity = Math.min(item.capacity - item.quantity, line.quantity);
    purchaseCost += quantity * SKU[item.sku].cost;
    return { ...item, quantity: item.quantity + quantity };
  });
  return { ...shop, items, order: undefined, purchaseCost, lastDeliveryTick: tick };
}

/** 校验建筑和在途运单。取消、断路、裁图、切换交通开关都不构成送达。 */
export function reconcileInventory(
  inventory: RetailInventory | undefined, grid: Tile[][], trips: Trip[],
  arrivals: Trip[] = [], tick = 0,
): RetailInventory | undefined {
  if (!inventory) return undefined;
  let shops = inventory.shops;
  let inTransit: Map<number, Trip> | undefined;
  for (const [key, shop] of Object.entries(inventory.shops)) {
    let next = getShopInventory({ inventory, grid }, shop.x, shop.y);
    const order = next?.order;
    if (next && order) {
      inTransit ??= new Map(trips.filter(t => t.freight).map(t => [t.id, t]));
      const arrived = arrivals.find(t => t.id === order.tripId);
      const valid = open(siteTile(grid, shop.x, shop.y)!.building) && sourceExists(grid, order);
      if (valid && matches(arrived, shop, order)) next = receive(shop, order, tick);
      else if (!valid || !matches(inTransit.get(order.tripId), shop, order)) next = { ...shop, order: undefined };
    }
    if (next === shop) continue;
    if (shops === inventory.shops) shops = { ...shops };
    if (next) shops[key] = next;
    else delete shops[key];
  }
  return shops === inventory.shops ? inventory : { shops };
}

/** 拆除店铺或货源立即撤回对应运单，保留其他交通和普通货运。 */
export function afterDemolition(state: Pick<GameState, 'inventory' | 'trips'>, grid: Tile[][]) {
  const inventory = reconcileInventory(state.inventory, grid, state.trips);
  if (inventory === state.inventory) return {};
  const trips = state.trips.filter(t => {
    if (!t.freight || t.destType !== 'freight') return true;
    const key = `${t.destX},${t.destY}`;
    return state.inventory?.shops[key]?.order?.tripId !== t.id || inventory?.shops[key]?.order?.tripId === t.id;
  });
  return { inventory, trips };
}

/** 恢复已拆店铺原有的流水，其他商铺在此期间发生的交易仍然有效。 */
export function undoInventory(current: RetailInventory | undefined, previous: RetailInventory | undefined, grid: Tile[][]) {
  if (!previous) return reconcileInventory(current, grid, []);
  const shops = { ...previous.shops };
  for (const [key, shop] of Object.entries(current?.shops ?? {})) {
    const b = siteTile(grid, shop.x, shop.y)?.building;
    if (b && rangeAt(b, shop.x, shop.y) === shop.range) shops[key] = shop;
  }
  return reconcileInventory({ shops }, grid, []);
}

/** 复用交通层的全图扫描和道路派车。每次最多尝试 12 条路径，断路的店轮换到队尾。 */
export function restock(
  grid: Tile[][], inventory: RetailInventory | undefined, stores: TileCoord[], sources: Supplier[],
  tick: number, limit: number, dispatch: (source: Supplier, shop: ShopInventory) => number | undefined,
): RetailInventory | undefined {
  let shops = inventory?.shops ?? {};
  const waiting: ShopInventory[] = [];
  for (const { x, y } of stores) {
    const key = `${x},${y}`;
    const shop = shops[key] ?? getShopInventory({ grid }, x, y);
    if (!shop) continue;
    if (!shops[key]) {
      if (shops === inventory?.shops) shops = { ...shops };
      shops[key] = shop;
    }
    if (limit && sources.length && !shop.order && stockStatus(shop) !== 'available') waiting.push(shop);
  }
  let attempts = 0;
  for (let i = 0; i < waiting.length && limit > 0 && attempts < 12; i++) {
    const shop = waiting[(i + tick) % waiting.length];
    const distance = (s: Supplier) => Math.abs(s.x - shop.x) + Math.abs(s.y - shop.y)
      + (s.sourceType === 'import' ? 2 * grid.length : 0);
    const nearest = sources.slice().sort((a, b) => distance(a) - distance(b));
    // 最近仓库被隔断时轮流尝试其他货源，外地订单从地图边缘入口出发。
    for (let j = 0; j < Math.min(3, nearest.length) && attempts < 12; j++) {
      const source = nearest[j < 2 ? j : 2 + tick % (nearest.length - 2)];
      attempts++;
      const tripId = dispatch(source, shop);
      if (tripId === undefined) continue;
      const lines = shop.items.filter(item => item.quantity < item.capacity)
        .map(item => ({ sku: item.sku, quantity: item.capacity - item.quantity }));
      const order = { sourceX: source.x, sourceY: source.y, sourceType: source.sourceType, tripId, departTick: tick, lines };
      if (shops === inventory?.shops) shops = { ...shops };
      shops[`${shop.x},${shop.y}`] = { ...shop, order };
      limit--;
      break;
    }
  }
  return shops === inventory?.shops ? inventory : { shops };
}

export function resizeInventory(inventory: RetailInventory, delta: number, size: number, trips: Trip[]): RetailInventory {
  const shops: RetailInventory['shops'] = {};
  const active = new Set(trips.filter(t => t.freight).map(t => t.id));
  for (const shop of Object.values(inventory.shops)) {
    const x = shop.x + delta, y = shop.y + delta;
    if (x < 0 || y < 0 || x >= size || y >= size) continue;
    const o = shop.order;
    const order = o && active.has(o.tripId)
      ? { ...o, sourceX: o.sourceX + delta, sourceY: o.sourceY + delta } : undefined;
    shops[`${x},${y}`] = { ...shop, x, y, order };
  }
  return { shops };
}

function count(n: number, fallback = 0) {
  return Number.isSafeInteger(n) && n >= 0 ? n : fallback;
}

/** 以当前商品目录及真实建筑为准，不信任存档中的容量、单价或任意坐标。 */
export function normalizeInventory(
  raw: RetailInventory | undefined, grid: Tile[][], trips: Trip[], tick: number,
): RetailInventory {
  const shops: RetailInventory['shops'] = {};
  const active = new Map(trips.filter(t => t.freight).map(t => [t.id, t]));
  for (const { x, y, building } of buildingTiles(grid)) {
    if (!isRetail(building.type)) continue;
    const key = `${x},${y}`;
    const shop = getShopInventory({ grid }, x, y);
    if (!shop) continue;
    shops[key] = shop;
    const saved = raw?.shops?.[key];
    if (!saved || saved.range !== shop.range || !Array.isArray(saved.items)) continue;
    for (const item of shop.items) {
      const old = saved.items.find(i => i?.sku === item.sku);
      if (!old) continue;
      item.quantity = Math.min(item.capacity, count(old.quantity));
      item.sold = count(old.sold);
      shop.sold += item.sold;
    }
    shop.lostSales = count(saved.lostSales);
    shop.substitutions = Math.min(shop.sold, count(saved.substitutions));
    shop.revenue = count(saved.revenue);
    shop.costOfGoods = count(saved.costOfGoods);
    shop.purchaseCost = count(saved.purchaseCost);
    if (saved.lastSaleTick != null) shop.lastSaleTick = Math.min(tick, count(saved.lastSaleTick));
    if (saved.lastDeliveryTick != null) shop.lastDeliveryTick = Math.min(tick, count(saved.lastDeliveryTick));
    const o = saved.order;
    if (!o || !Array.isArray(o.lines) || !matches(active.get(o.tripId), shop, o)
      || !sourceExists(grid, o) || (o.sourceType !== 'import' && !supplierTypes.has(o.sourceType))) continue;
    const lines: Line[] = [];
    for (const item of shop.items) {
      const line = o.lines.find(l => l?.sku === item.sku);
      const quantity = line && Math.min(count(line.quantity), item.capacity - item.quantity);
      if (quantity) lines.push({ sku: item.sku, quantity });
    }
    if (lines.length) shop.order = {
      sourceX: o.sourceX, sourceY: o.sourceY, sourceType: o.sourceType,
      departTick: o.departTick, tripId: o.tripId, lines,
    };
  }
  return { shops };
}
