import { pitches, parcels } from './sports';
import { msg } from 'gt-next';
import type { LandmarkDefinition } from './landmarks';

// 直接建造的固定外观，不改变分区自动生长时按位置选取的变体。
const home = {
  group: 'residential', sheet: 'water1', size: 2, maxJobs: 0, pollution: 0, scale: 1.18,
} as const;
const shop = {
  group: 'commercial', sheet: 'shops', size: 1, maxPop: 0, pollution: 1, landValue: 20,
  visitorVenue: true, scale: 1.03,
} as const;
const factory = {
  group: 'industrial', sheet: 'water1', size: 2, maxPop: 0, landValue: -6, scale: 1.16,
} as const;
const field = {
  group: 'agriculture', sheet: 'farm', size: 1, maxPop: 0, maxJobs: 4, pollution: -2,
  cost: 90, landValue: 5, scale: 1.05,
} as const;
const ranch = { ...field, row: 1, maxJobs: 8, pollution: 2, cost: 180 } as const;
const farm = { ...field, maxJobs: 10, cost: 240, pollution: 1 } as const;
const leisure = {
  group: 'parks', sheet: 'rides', size: 2, maxPop: 0, pollution: 0, landValue: 32, scale: 1.1,
  auraRadius: 3, auraBonus: 4,
} as const;

/** 对应分享码的新增建筑区段，序号与菜单分组无关，后续只在末尾追加。 */
export const CITY_BUILDINGS = [
  // 住宅
  { ...home, type: 'solar_house', row: 0, col: 0, size: 1, cost: 260, maxPop: 8, landValue: 16,
    name: msg('光伏小宅'), description: msg('1×1 屋顶铺有太阳能板的独栋住宅') },
  { ...home, type: 'terrace_villa', row: 0, col: 1, cost: 600, maxPop: 16, landValue: 32,
    name: msg('露台别墅'), description: msg('2×2 现代别墅，带木质露台和一个前院专属车位') },
  { ...home, type: 'pool_villa', row: 0, col: 2, cost: 1500, maxPop: 20, landValue: 65,
    name: msg('泳池别墅'), description: msg('2×2 别墅，带私人泳池、花园和一个专属车位') },
  { ...home, type: 'brick_apartments', row: 0, col: 3, cost: 2200, maxPop: 100, pollution: 2, landValue: 36,
    name: msg('红砖公寓'), description: msg('2×2 临街的多层砖墙公寓') },
  { ...home, type: 'color_block_homes', sheet: 'dense', row: 1, col: 1, cost: 3000, maxPop: 136, pollution: 2, landValue: 44,
    name: msg('彩色街坊'), description: msg('2×2 高低错落的彩色联排住宅') },
  { ...home, type: 'slate_cottage', sheet: 'shops', row: 5, col: 1, size: 1, cost: 220, maxPop: 7, landValue: 14,
    name: msg('青瓦木屋'), description: msg('1×1 带烟囱和前廊的木屋') },

  // 商业与街区小店
  { ...shop, type: 'corner_bistro', sheet: 'water1', row: 1, col: 0, cost: 320, maxJobs: 15, scale: 1.2,
    name: msg('街角餐厅'), description: msg('1×1 红白遮阳篷下设有露天餐位') },
  { ...shop, type: 'glass_office', sheet: 'water1', row: 1, col: 2, size: 2, cost: 1800, maxJobs: 96, landValue: 43, scale: 1.2,
    name: msg('玻璃办公楼'), description: msg('2×2 横向玻璃幕墙的低层办公楼') },
  { ...shop, type: 'neighborhood_mall', sheet: 'water1', row: 1, col: 4, size: 2, cost: 3600, maxJobs: 125, landValue: 46, scale: 1.12,
    name: msg('街区购物广场'), description: msg('2×2 带连廊与中庭的商业广场') },
  { ...shop, type: 'pool_resort', sheet: 'dense', row: 1, col: 2, size: 2, cost: 4200, maxJobs: 88, landValue: 58,
    auraRadius: 4, auraBonus: 6, name: msg('泳池度假酒店'), description: msg('2×2 露天泳池环绕的度假酒店，提升周边地价') },
  { ...shop, type: 'retro_cinema', row: 2, col: 0, cost: 650, maxJobs: 22,
    name: msg('街区电影院'), description: msg('1×1 带复古灯牌的小型电影院') },
  { ...shop, type: 'surf_shop', row: 2, col: 1, cost: 360, maxJobs: 12,
    name: msg('冲浪用品店'), description: msg('1×1 木屋门前陈列着各色冲浪板') },
  { ...shop, type: 'bubble_cafe', row: 2, col: 2, cost: 540, maxJobs: 20,
    name: msg('泡泡咖啡馆'), description: msg('1×1 透明圆顶围成的甜品咖啡馆') },
  { ...shop, type: 'retro_diner', row: 2, col: 3, cost: 480, maxJobs: 20,
    name: msg('复古快餐厅'), description: msg('1×1 银色车厢式快餐厅') },
  { ...shop, type: 'timber_inn', row: 2, col: 4, cost: 620, maxJobs: 23,
    name: msg('木梁客栈'), description: msg('1×1 坡屋顶和外露木梁的老街旅馆') },
  { ...shop, type: 'neon_arcade', row: 3, col: 3, cost: 480, maxJobs: 16,
    name: msg('霓虹街机厅'), description: msg('1×1 带霓虹灯光的街机游戏厅') },

  // 工业、科研与社区
  { ...factory, type: 'brick_workshop', row: 2, col: 0, size: 1, cost: 330, maxJobs: 34, pollution: 12,
    name: msg('红砖工坊'), description: msg('1×1 单烟囱的小型街区工坊') },
  { ...factory, type: 'sawtooth_factory', row: 2, col: 1, cost: 1200, maxJobs: 88, pollution: 26,
    name: msg('锯齿顶厂房'), description: msg('2×2 锯齿形采光屋顶的制造车间') },
  { ...factory, type: 'pipe_factory', row: 2, col: 2, cost: 2100, maxJobs: 115, pollution: 38, landValue: -14,
    name: msg('管道加工厂'), description: msg('2×2 管线密集的加工厂，岗位多、污染高') },
  { ...factory, type: 'freight_depot', row: 2, col: 3, cost: 960, maxJobs: 65, pollution: 16,
    name: msg('货运仓库'), description: msg('2×2 配备多座货车装卸台的仓库') },
  { ...factory, type: 'vehicle_workshop', row: 3, col: 3, cost: 760, maxJobs: 48, pollution: 10,
    name: msg('车辆维修厂'), description: msg('2×2 带维修车位和停车坪的厂房') },
  { ...factory, type: 'microbrewery', sheet: 'shops', row: 1, col: 0, size: 1, cost: 420, maxJobs: 26, pollution: 8,
    name: msg('精酿工坊'), description: msg('1×1 带铜制蒸馏设备的小型酿造厂') },
  { ...factory, type: 'tech_campus', group: 'research', size: parcels.tech_campus, row: 3, col: 2, cost: 3400, maxJobs: 106, pollution: 1,
    landValue: 48, visitorVenue: true, name: msg('创新研发中心'), description: msg('140 米园区，玻璃中庭连接两侧实验楼，提供科研岗位') },
  { ...factory, type: 'youth_center', group: 'community', row: 3, col: 4, cost: 1050, maxJobs: 26, pollution: 0,
    landValue: 30, visitorVenue: true, name: msg('青少年活动中心'), description: msg('2×2 设有户外球场和活动室的社区中心') },
  { ...factory, type: 'mill_arts_center', group: 'community', sheet: 'dense', row: 0, col: 4, cost: 2300,
    maxJobs: 58, pollution: 0, landValue: 38, culturalVenue: true, auraRadius: 3, auraBonus: 5,
    name: msg('旧厂艺术区'), description: msg('2×2 由红砖厂房改建的艺术展厅和工作室') },

  // 农田和畜舍也可单独选取，避免靠反复放置小工厂来碰运气。
  { ...field, type: 'corn_field', row: 0, col: 0, name: msg('玉米田'), description: msg('1×1 成排种植的青玉米') },
  { ...field, type: 'wheat_field', row: 0, col: 1, name: msg('小麦田'), description: msg('1×1 金黄的麦田') },
  { ...field, type: 'sunflower_field', row: 0, col: 2, name: msg('向日葵田'), description: msg('1×1 盛开的向日葵') },
  { ...field, type: 'pumpkin_patch', row: 0, col: 3, name: msg('南瓜地'), description: msg('1×1 藤蔓间结满南瓜') },
  { ...field, type: 'tomato_patch', row: 0, col: 4, name: msg('番茄地'), description: msg('1×1 露天种植的番茄') },
  { ...ranch, type: 'dairy_barn', col: 0, name: msg('奶牛场'), description: msg('1×1 红色牛舍和储料塔') },
  { ...ranch, type: 'chicken_coop', col: 1, name: msg('养鸡场'), description: msg('1×1 围有木栅栏的散养鸡舍') },
  { ...ranch, type: 'sheep_pasture', col: 2, name: msg('绵羊牧场'), description: msg('1×1 带围栏的放牧草地') },
  { ...ranch, type: 'pig_pen', col: 3, name: msg('养猪场'), description: msg('1×1 木棚和露天猪圈') },
  { ...ranch, type: 'horse_stable', col: 4, name: msg('马厩'), description: msg('1×1 带活动围场的马舍') },
  { ...home, type: 'farmhouse', group: 'agriculture', sheet: 'farm', row: 2, col: 0, size: 1, cost: 240, maxPop: 8, landValue: 14,
    name: msg('农家小院'), description: msg('1×1 白色栅栏围成的乡村住宅') },
  { ...farm, type: 'grain_silo', row: 2, col: 1, name: msg('谷物筒仓'), description: msg('1×1 储藏谷物的金属筒仓') },
  { ...farm, type: 'hay_barn', row: 2, col: 2, name: msg('干草仓'), description: msg('1×1 木制谷仓与干草捆') },
  { ...farm, type: 'tractor_shed', row: 2, col: 3, name: msg('农机库'), description: msg('1×1 停放和检修拖拉机的机库') },
  { ...farm, type: 'windmill', row: 2, col: 4, name: msg('风车磨坊'), description: msg('1×1 传统风力磨粉作坊') },
  { ...field, type: 'fruit_orchard', row: 3, col: 0, name: msg('苹果园'), description: msg('1×1 果树成行的小果园') },
  { ...field, type: 'vineyard', row: 3, col: 1, name: msg('葡萄园'), description: msg('1×1 搭架栽培的葡萄园') },
  { ...field, type: 'apiary', row: 3, col: 2, name: msg('养蜂场'), description: msg('1×1 花间摆放的木质蜂箱') },
  { ...field, type: 'fish_pond', row: 3, col: 3, name: msg('养殖鱼塘'), description: msg('1×1 带木栈桥的淡水鱼塘') },
  { ...farm, type: 'farm_greenhouse', row: 3, col: 4, name: msg('蔬菜温室'), description: msg('1×1 玻璃顶蔬菜大棚') },
  { ...farm, type: 'dairy_plant', row: 4, col: 0, cost: 380, maxJobs: 22, pollution: 5,
    name: msg('乳品加工厂'), description: msg('1×1 带储奶罐的乳品加工车间') },
  { ...farm, type: 'watermill', row: 4, col: 1, name: msg('水车磨坊'), description: msg('1×1 自带水渠的乡村磨坊') },
  { ...farm, type: 'smokehouse', row: 4, col: 2, pollution: 4, name: msg('熏制小屋'), description: msg('1×1 带烟囱的农产熏制作坊') },
  { ...farm, type: 'feed_mill', row: 4, col: 3, name: msg('饲料加工站'), description: msg('1×1 红色厂房和一对料仓') },
  { ...farm, type: 'farmers_market', row: 4, col: 4, visitorVenue: true, name: msg('农夫市集'), description: msg('1×1 出售本地蔬果的露天摊铺') },
  { ...farm, type: 'farm_winery', sheet: 'shops', row: 5, col: 3, visitorVenue: true,
    name: msg('乡村酒坊'), description: msg('1×1 设有发酵罐和酒桶的木屋酒坊') },

  // 公园、运动场与滨水设施
  { ...leisure, type: 'woodland_pond', sheet: 'new1', row: 1, col: 0, cost: 700, maxJobs: 5, pollution: -14,
    name: msg('林间湖公园'), description: msg('2×2 环湖步道穿过林地，改善周边环境') },
  { ...leisure, type: 'carnival_park', sheet: 'water1', row: 4, col: 4, size: 3, cost: 6400, maxJobs: 58, pollution: 4,
    name: msg('城市嘉年华'), description: msg('3×3 小型过山车与旋转木马组成的游乐园') },
  { ...leisure, type: 'ferris_wheel', row: 0, col: 3, cost: 2700, maxJobs: 16,
    name: msg('摩天轮'), description: msg('2×2 彩色座舱的观景摩天轮，提升周边地价') },
  { ...leisure, type: 'observation_tower', row: 1, col: 2, cost: 3200, maxJobs: 20, visitorVenue: true,
    name: msg('高空观景塔'), description: msg('2×2 顶部设有环形观景台的高塔') },
  { ...leisure, type: 'log_flume', size: parcels.log_flume, row: 4, col: 0, cost: 2000, maxJobs: 15,
    name: msg('激流勇进'), description: msg('100 米场地，设有木船滑道和水池的游乐设施') },
  { ...leisure, type: 'river_rapids', size: parcels.river_rapids, row: 4, col: 1, cost: 2200, maxJobs: 16,
    name: msg('峡谷漂流'), description: msg('120 米场地，穿过木屋与山岩的环形漂流河道') },
  { ...leisure, type: 'clay_tennis_court', group: 'sports', sheet: 'parks', row: 0, col: 0, size: pitches.clay_tennis_court, cost: 220, maxJobs: 1,
    pollution: -3, landValue: 14, auraBonus: 2, name: msg('社区网球场'), description: msg('23.77 × 10.97 米带围网的露天网球场') },
  { ...leisure, type: 'twin_tennis_courts', group: 'sports', sheet: 'new1', row: 1, col: 2, cost: 720, maxJobs: 5,
    pollution: -5, name: msg('双联网球场'), description: msg('2×2 两片相邻的蓝色硬地网球场') },
  { ...leisure, type: 'dune_beach', group: 'waterfront', sheet: 'parks', row: 4, col: 2, size: 1, cost: 160, maxJobs: 1,
    pollution: -3, auraBonus: 2, name: msg('沙丘海滩'), description: msg('1×1 长有滨海草丛的沙滩，须紧邻水域') },
  { ...leisure, type: 'weathered_pier', group: 'waterfront', sheet: 'parks', row: 4, col: 3, size: 1, cost: 260, maxJobs: 1,
    auraBonus: 2, name: msg('旧栈桥遗址'), description: msg('1×1 保留旧码头木桩的滨水景观，须紧邻水域') },
  { ...factory, type: 'cargo_wharf', size: parcels.cargo_wharf, group: 'waterfront', sheet: 'dense', row: 4, col: 3, cost: 4200, maxJobs: 96, pollution: 9,
    name: msg('货轮装卸港'), description: msg('120 米岸线的龙门吊货运港，须紧邻水域') },
  { ...leisure, type: 'sailing_museum', group: 'waterfront', row: 5, col: 4, cost: 3800, maxJobs: 30, culturalVenue: true,
    name: msg('帆船博物馆'), description: msg('2×2 古帆船改建的海事展馆，须紧邻水域') },
  { ...leisure, type: 'space_exhibition', group: 'landmark', sheet: 'new1', row: 2, col: 4, cost: 5600,
    maxJobs: 65, culturalVenue: true, auraRadius: 4, auraBonus: 6,
    name: msg('航天展览馆'), description: msg('2×2 陈列航天飞机和运载火箭的科普展馆') },
] as const satisfies readonly LandmarkDefinition[];
