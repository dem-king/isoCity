/**
 * IsoCoaster Game State Types
 */

import { Building, BuildingType } from './buildings';
import { Coaster, TrackPiece, TrackDirection, CoasterType, CoasterCategory } from './tracks';
import { Guest, ParkFinances, ParkStats, ParkSettings, Staff, WeatherState } from './economy';

// =============================================================================
// TOOL TYPES
// =============================================================================

export type Tool =
  // Basic tools
  | 'select'
  | 'bulldoze'
  | 'path'
  | 'queue'
  
  // Terrain/Zoning
  | 'zone_water'
  | 'zone_land'
  
  // Coaster building - track pieces
  | 'coaster_build'
  | 'coaster_track'
  | 'coaster_turn_left'
  | 'coaster_turn_right'
  | 'coaster_slope_up'
  | 'coaster_slope_down'
  | 'coaster_loop'
  | 'coaster_station'
  
  // Coaster type selection - Wooden
  | 'coaster_type_wooden_classic'
  | 'coaster_type_wooden_twister'
  
  // Coaster type selection - Steel
  | 'coaster_type_steel_sit_down'
  | 'coaster_type_steel_standup'
  | 'coaster_type_steel_inverted'
  | 'coaster_type_steel_floorless'
  | 'coaster_type_steel_wing'
  | 'coaster_type_steel_flying'
  | 'coaster_type_steel_4d'
  | 'coaster_type_steel_spinning'
  | 'coaster_type_launch_coaster'
  | 'coaster_type_hyper_coaster'
  | 'coaster_type_giga_coaster'
  
  // Coaster type selection - Water
  | 'coaster_type_water_coaster'
  
  // Coaster type selection - Specialty
  | 'coaster_type_mine_train'
  | 'coaster_type_bobsled'
  | 'coaster_type_suspended'
  
  // Trees & Vegetation
  | 'tree_oak' | 'tree_maple' | 'tree_birch' | 'tree_elm' | 'tree_willow'
  | 'tree_pine' | 'tree_spruce' | 'tree_fir' | 'tree_cedar' | 'tree_redwood'
  | 'tree_palm' | 'tree_banana' | 'tree_bamboo' | 'tree_coconut' | 'tree_tropical'
  | 'tree_cherry' | 'tree_magnolia' | 'tree_dogwood' | 'tree_jacaranda' | 'tree_wisteria'
  | 'bush_hedge' | 'bush_flowering' | 'topiary_ball' | 'topiary_spiral' | 'topiary_animal'
  | 'flowers_bed' | 'flowers_planter' | 'flowers_hanging' | 'flowers_wild' | 'ground_cover'
  
  // Path Furniture
  | 'bench_wooden' | 'bench_metal' | 'bench_ornate' | 'bench_modern' | 'bench_rustic'
  | 'lamp_victorian' | 'lamp_modern' | 'lamp_themed' | 'lamp_double' | 'lamp_pathway'
  | 'trash_can_basic' | 'trash_can_fancy' | 'trash_can_themed'
  
  // Food - American
  | 'food_hotdog' | 'food_burger' | 'food_fries' | 'food_corndog' | 'food_pretzel'
  // Food - Sweet Treats
  | 'food_icecream' | 'food_cotton_candy' | 'food_candy_apple' | 'food_churros' | 'food_funnel_cake'
  // Food - Drinks
  | 'drink_soda' | 'drink_lemonade' | 'drink_smoothie' | 'drink_coffee' | 'drink_slushie'
  // Food - Snacks
  | 'snack_popcorn' | 'snack_nachos' | 'snack_pizza' | 'snack_cookies' | 'snack_donuts'
  // Food - International
  | 'food_tacos' | 'food_noodles' | 'food_kebab' | 'food_crepes' | 'food_waffles'
  // Food - Themed Carts
  | 'cart_pirate' | 'cart_space' | 'cart_medieval' | 'cart_western' | 'cart_tropical'
  
  // Shops - Gift shops
  | 'shop_souvenir' | 'shop_emporium' | 'shop_photo' | 'shop_ticket' | 'shop_collectibles'
  // Shops - Toy shops
  | 'shop_toys' | 'shop_plush' | 'shop_apparel' | 'shop_bricks' | 'shop_rc'
  // Shops - Candy
  | 'shop_candy' | 'shop_fudge' | 'shop_jewelry' | 'shop_popcorn_shop' | 'shop_soda_fountain'
  // Shops - Games
  | 'game_ring_toss' | 'game_balloon' | 'game_shooting' | 'game_darts' | 'game_basketball'
  // Shops - Entertainment
  | 'arcade_building' | 'vr_experience' | 'photo_booth' | 'caricature' | 'face_paint'
  // Shops - Services
  | 'restroom' | 'first_aid' | 'lockers' | 'stroller_rental' | 'atm'
  
  // Fountains & Water Features
  | 'fountain_small_1' | 'fountain_small_2' | 'fountain_small_3' | 'fountain_small_4' | 'fountain_small_5'
  | 'fountain_medium_1' | 'fountain_medium_2' | 'fountain_medium_3' | 'fountain_medium_4' | 'fountain_medium_5'
  | 'fountain_large_1' | 'fountain_large_2' | 'fountain_large_3' | 'fountain_large_4' | 'fountain_large_5'
  | 'pond_small' | 'pond_medium' | 'pond_large' | 'pond_koi' | 'pond_lily'
  | 'splash_pad' | 'water_jets' | 'mist_fountain' | 'interactive_fountain' | 'dancing_fountain'
  
  // Rides Small - Kiddie
  | 'ride_kiddie_coaster' | 'ride_kiddie_train' | 'ride_kiddie_planes' | 'ride_kiddie_boats' | 'ride_kiddie_cars'
  // Rides Small - Spinning
  | 'ride_teacups' | 'ride_scrambler' | 'ride_tilt_a_whirl' | 'ride_spinning_apples' | 'ride_whirlwind'
  // Rides Small - Classic
  | 'ride_carousel' | 'ride_antique_cars' | 'ride_monorail_car' | 'ride_sky_ride_car' | 'ride_train_car'
  // Rides Small - Driving/Theater
  | 'ride_bumper_cars' | 'ride_go_karts' | 'ride_simulator' | 'ride_motion_theater' | 'ride_4d_theater'
  // Rides Small - Water
  | 'ride_bumper_boats' | 'ride_paddle_boats' | 'ride_lazy_river' | 'ride_water_play' | 'ride_splash_zone'
  // Rides Small - Dark Rides
  | 'ride_haunted_house' | 'ride_ghost_train' | 'ride_dark_ride' | 'ride_tunnel' | 'ride_themed_facade'
  
  // Rides Large - Ferris Wheels
  | 'ride_ferris_classic' | 'ride_ferris_modern' | 'ride_ferris_observation' | 'ride_ferris_double' | 'ride_ferris_led'
  // Rides Large - Drop/Tower
  | 'ride_drop_tower' | 'ride_space_shot' | 'ride_observation_tower' | 'ride_sky_swing' | 'ride_star_flyer'
  // Rides Large - Swing
  | 'ride_swing_ride' | 'ride_wave_swinger' | 'ride_flying_scooters' | 'ride_enterprise' | 'ride_loop_o_plane'
  // Rides Large - Thrill
  | 'ride_top_spin' | 'ride_frisbee' | 'ride_afterburner' | 'ride_inversion' | 'ride_meteorite'
  // Rides Large - Transport/Water
  | 'ride_log_flume' | 'ride_rapids' | 'ride_train_station' | 'ride_monorail_station' | 'ride_chairlift'
  // Rides Large - Shows
  | 'show_4d' | 'show_stunt' | 'show_dolphin' | 'show_amphitheater' | 'show_parade_float'
  
  // Infrastructure
  | 'park_entrance' | 'staff_building';

// =============================================================================
// TOOL INFO
// =============================================================================

export interface ToolInfo {
  name: string;
  cost: number;
  description: string;
  size?: { width: number; height: number };
  category: ToolCategory;
}

export type ToolCategory =
  | 'tools'
  | 'paths'
  | 'terrain'
  | 'coasters'
  | 'trees'
  | 'flowers'
  | 'furniture'
  | 'fountains'
  | 'food'
  | 'shops'
  | 'rides_small'
  | 'rides_large'
  | 'theming'
  | 'infrastructure';

export const TOOL_INFO: Record<Tool, ToolInfo> = {
  select: { name: '选择', cost: 0, description: '选择并查看', category: 'tools' },
  bulldoze: { name: '拆除', cost: 10, description: '移除物体', category: 'tools' },
  path: { name: '步道', cost: 10, description: '修建游客步道', category: 'paths' },
  queue: { name: '排队通道', cost: 15, description: '修建游乐设施排队区', category: 'paths' },
  
  // Terrain/Zoning
  zone_water: { name: '水域改造', cost: 500, description: '将陆地改造为水域', category: 'terrain' },
  zone_land: { name: '土地改造', cost: 500, description: '将水域改造为陆地', category: 'terrain' },
  
  coaster_build: { name: '过山车建造模式', cost: 0, description: '开始建造过山车', category: 'coasters' },
  coaster_track: { name: '轨道：直线', cost: 20, description: '放置直线轨道段', category: 'coasters' },
  coaster_turn_left: { name: '轨道：左转', cost: 25, description: '放置左转轨道段', category: 'coasters' },
  coaster_turn_right: { name: '轨道：右转', cost: 25, description: '放置右转轨道段', category: 'coasters' },
  coaster_slope_up: { name: '轨道：上坡', cost: 30, description: '放置上升轨道段', category: 'coasters' },
  coaster_slope_down: { name: '轨道：下坡', cost: 30, description: '放置下降轨道段', category: 'coasters' },
  coaster_loop: { name: '轨道：回环', cost: 150, description: '放置垂直回环部件', category: 'coasters' },
  coaster_station: { name: '过山车车站', cost: 500, description: '放置过山车车站', category: 'coasters', size: { width: 1, height: 1 } },
  
  // Wooden Coasters
  coaster_type_wooden_classic: { name: '经典木质过山车', cost: 50, description: '带失重坡道的传统木质过山车', category: 'coasters' },
  coaster_type_wooden_twister: { name: '木质扭转过山车', cost: 60, description: '转弯凌厉的木质过山车', category: 'coasters' },
  
  // Steel Coasters
  coaster_type_steel_sit_down: { name: '钢制坐式过山车', cost: 80, description: '带翻转的经典钢制过山车', category: 'coasters' },
  coaster_type_steel_standup: { name: '站立式过山车', cost: 90, description: '乘客站立游玩', category: 'coasters' },
  coaster_type_steel_inverted: { name: '悬挂式过山车', cost: 100, description: '悬挂于轨道下方并带翻转', category: 'coasters' },
  coaster_type_steel_floorless: { name: '无地板过山车', cost: 110, description: '乘客脚下无地板的钢制过山车', category: 'coasters' },
  coaster_type_steel_wing: { name: '翼式过山车', cost: 130, description: '座位延伸至轨道两侧', category: 'coasters' },
  coaster_type_steel_flying: { name: '飞行过山车', cost: 140, description: '乘客面朝下悬挂', category: 'coasters' },
  coaster_type_steel_4d: { name: '4D 过山车', cost: 200, description: '座位在游玩中独立旋转', category: 'coasters' },
  coaster_type_steel_spinning: { name: '旋转过山车', cost: 70, description: '车厢在游玩中自由旋转', category: 'coasters' },
  coaster_type_launch_coaster: { name: '弹射过山车', cost: 150, description: '从车站高速弹射出发', category: 'coasters' },
  coaster_type_hyper_coaster: { name: '超高过山车', cost: 120, description: '高耸快速、主打失重的过山车', category: 'coasters' },
  coaster_type_giga_coaster: { name: '巨型过山车', cost: 180, description: '超过 300 英尺的巨型过山车', category: 'coasters' },
  
  // Water Coasters
  coaster_type_water_coaster: { name: '水上过山车', cost: 100, description: '带溅水段落的过山车', category: 'coasters' },
  
  // Specialty Coasters
  coaster_type_mine_train: { name: '矿山列车', cost: 55, description: '矿车主题家庭过山车', category: 'coasters' },
  coaster_type_bobsled: { name: '雪橇过山车', cost: 60, description: '在半管轨道上运行的过山车', category: 'coasters' },
  coaster_type_suspended: { name: '悬挂摆动式', cost: 85, description: '车厢在轨道下自由摆动', category: 'coasters' },
  
  // Trees (sample - will be expanded)
  tree_oak: { name: '橡树', cost: 30, description: '落叶遮荫树', category: 'trees' },
  tree_maple: { name: '枫树', cost: 30, description: '多彩枫树', category: 'trees' },
  tree_birch: { name: '白桦树', cost: 25, description: '白桦', category: 'trees' },
  tree_elm: { name: '榆树', cost: 30, description: '经典榆树', category: 'trees' },
  tree_willow: { name: '柳树', cost: 40, description: '垂柳', category: 'trees' },
  tree_pine: { name: '松树', cost: 25, description: '常青松', category: 'trees' },
  tree_spruce: { name: '云杉', cost: 25, description: '蓝云杉', category: 'trees' },
  tree_fir: { name: '冷杉', cost: 25, description: '道格拉斯冷杉', category: 'trees' },
  tree_cedar: { name: '雪松', cost: 35, description: '芳香雪松', category: 'trees' },
  tree_redwood: { name: '红杉', cost: 50, description: '巨型红杉', category: 'trees' },
  tree_palm: { name: '棕榈树', cost: 40, description: '热带棕榈', category: 'trees' },
  tree_banana: { name: '香蕉树', cost: 35, description: '热带香蕉树', category: 'trees' },
  tree_bamboo: { name: '竹子', cost: 20, description: '竹丛', category: 'trees' },
  tree_coconut: { name: '椰子树', cost: 45, description: '热带椰子树', category: 'trees' },
  tree_tropical: { name: '热带树', cost: 40, description: '奇异热带树', category: 'trees' },
  tree_cherry: { name: '樱花', cost: 50, description: '美丽的樱花', category: 'trees' },
  tree_magnolia: { name: '木兰', cost: 45, description: '开花木兰', category: 'trees' },
  tree_dogwood: { name: '山茱萸', cost: 40, description: '开花山茱萸', category: 'trees' },
  tree_jacaranda: { name: '蓝花楹', cost: 50, description: '紫色蓝花楹', category: 'trees' },
  tree_wisteria: { name: '紫藤', cost: 55, description: '垂挂紫藤', category: 'trees' },
  bush_hedge: { name: '树篱', cost: 15, description: '修剪整齐的树篱', category: 'trees' },
  bush_flowering: { name: '花丛', cost: 20, description: '多彩花丛', category: 'trees' },
  topiary_ball: { name: '球形绿雕', cost: 35, description: '球形绿雕', category: 'trees' },
  topiary_spiral: { name: '螺旋绿雕', cost: 45, description: '螺旋绿雕', category: 'trees' },
  topiary_animal: { name: '动物绿雕', cost: 60, description: '动物造型绿雕', category: 'trees' },
  flowers_bed: { name: '花坛', cost: 20, description: '多彩花坛', category: 'flowers' },
  flowers_planter: { name: '花盆', cost: 25, description: '花槽', category: 'flowers' },
  flowers_hanging: { name: '吊挂花卉', cost: 30, description: '吊挂花篮', category: 'flowers' },
  flowers_wild: { name: '野花', cost: 15, description: '天然野花', category: 'flowers' },
  ground_cover: { name: '地被植物', cost: 10, description: '低矮地被植物', category: 'flowers' },
  
  // Path furniture
  bench_wooden: { name: '木长椅', cost: 50, description: '经典木长椅', category: 'furniture' },
  bench_metal: { name: '金属长椅', cost: 60, description: '现代金属长椅', category: 'furniture' },
  bench_ornate: { name: '华丽长椅', cost: 80, description: '装饰长椅', category: 'furniture' },
  bench_modern: { name: '现代长椅', cost: 70, description: '现代长椅', category: 'furniture' },
  bench_rustic: { name: '原木长椅', cost: 55, description: '原木长椅', category: 'furniture' },
  lamp_victorian: { name: '维多利亚路灯', cost: 100, description: '经典路灯', category: 'furniture' },
  lamp_modern: { name: '现代路灯', cost: 80, description: '现代路灯', category: 'furniture' },
  lamp_themed: { name: '主题路灯', cost: 120, description: '主题装饰灯', category: 'furniture' },
  lamp_double: { name: '双头路灯', cost: 150, description: '双头灯', category: 'furniture' },
  lamp_pathway: { name: '步道灯', cost: 60, description: '低矮步道灯', category: 'furniture' },
  trash_can_basic: { name: '垃圾桶', cost: 30, description: '普通垃圾桶', category: 'furniture' },
  trash_can_fancy: { name: '精致垃圾桶', cost: 50, description: '装饰垃圾桶', category: 'furniture' },
  trash_can_themed: { name: '主题垃圾桶', cost: 70, description: '主题垃圾桶', category: 'furniture' },
  
  // Fountains - Small
  fountain_small_1: { name: '小喷泉', cost: 150, description: '简易小喷泉', category: 'fountains' },
  fountain_small_2: { name: '小型层叠喷泉', cost: 175, description: '小型层叠喷泉', category: 'fountains' },
  fountain_small_3: { name: '小型经典喷泉', cost: 180, description: '经典小喷泉', category: 'fountains' },
  fountain_small_4: { name: '小型现代喷泉', cost: 200, description: '现代小喷泉', category: 'fountains' },
  fountain_small_5: { name: '小型华丽喷泉', cost: 220, description: '华丽小喷泉', category: 'fountains' },
  
  // Fountains - Medium
  fountain_medium_1: { name: '中喷泉', cost: 350, description: '标准中喷泉', category: 'fountains' },
  fountain_medium_2: { name: '中型层叠喷泉', cost: 400, description: '层叠中喷泉', category: 'fountains' },
  fountain_medium_3: { name: '中型经典喷泉', cost: 425, description: '经典中喷泉', category: 'fountains' },
  fountain_medium_4: { name: '中型现代喷泉', cost: 450, description: '现代中喷泉', category: 'fountains' },
  fountain_medium_5: { name: '中型华丽喷泉', cost: 500, description: '华丽中喷泉', category: 'fountains' },
  
  // Fountains - Large
  fountain_large_1: { name: '大喷泉', cost: 800, description: '宏伟的大喷泉', category: 'fountains', size: { width: 2, height: 2 } },
  fountain_large_2: { name: '大型层叠喷泉', cost: 900, description: '层叠大喷泉', category: 'fountains', size: { width: 2, height: 2 } },
  fountain_large_3: { name: '大型经典喷泉', cost: 950, description: '经典大喷泉', category: 'fountains', size: { width: 2, height: 2 } },
  fountain_large_4: { name: '大型现代喷泉', cost: 1000, description: '现代大喷泉', category: 'fountains', size: { width: 2, height: 2 } },
  fountain_large_5: { name: '大型华丽喷泉', cost: 1200, description: '华丽大喷泉', category: 'fountains', size: { width: 2, height: 2 } },
  
  // Ponds
  pond_small: { name: '小池塘', cost: 200, description: '小型景观池塘', category: 'fountains' },
  pond_medium: { name: '中池塘', cost: 350, description: '中型景观池塘', category: 'fountains' },
  pond_large: { name: '大池塘', cost: 500, description: '大型景观池塘', category: 'fountains', size: { width: 2, height: 2 } },
  pond_koi: { name: '锦鲤池', cost: 600, description: '锦鲤池', category: 'fountains' },
  pond_lily: { name: '睡莲池', cost: 400, description: '睡莲池', category: 'fountains' },
  
  // Interactive Water Features
  splash_pad: { name: '戏水区', cost: 450, description: '互动戏水区', category: 'fountains' },
  water_jets: { name: '水柱', cost: 300, description: '跳跃水柱', category: 'fountains' },
  mist_fountain: { name: '雾森喷泉', cost: 350, description: '降温喷雾喷泉', category: 'fountains' },
  interactive_fountain: { name: '互动喷泉', cost: 550, description: '游客感应喷泉', category: 'fountains' },
  dancing_fountain: { name: '音乐喷泉', cost: 800, description: '编排水秀', category: 'fountains', size: { width: 2, height: 2 } },
  
  // Food - American
  food_hotdog: { name: '热狗摊', cost: 200, description: '售卖热狗', category: 'food' },
  food_burger: { name: '汉堡摊', cost: 250, description: '售卖汉堡', category: 'food' },
  food_fries: { name: '薯条摊', cost: 180, description: '售卖薯条', category: 'food' },
  food_corndog: { name: '玉米热狗摊', cost: 200, description: '售卖玉米热狗', category: 'food' },
  food_pretzel: { name: '椒盐卷饼摊', cost: 180, description: '售卖椒盐卷饼', category: 'food' },
  // Food - Sweet Treats
  food_icecream: { name: '冰淇淋摊', cost: 200, description: '售卖冰淇淋', category: 'food' },
  food_cotton_candy: { name: '棉花糖', cost: 150, description: '售卖棉花糖', category: 'food' },
  food_candy_apple: { name: '糖苹果', cost: 150, description: '售卖糖苹果', category: 'food' },
  food_churros: { name: '吉拿棒摊', cost: 180, description: '售卖吉拿棒', category: 'food' },
  food_funnel_cake: { name: '漏斗蛋糕', cost: 200, description: '售卖漏斗蛋糕', category: 'food' },
  // Food - Drinks
  drink_soda: { name: '汽水摊', cost: 150, description: '售卖冷饮', category: 'food' },
  drink_lemonade: { name: '柠檬水摊', cost: 150, description: '鲜榨柠檬水', category: 'food' },
  drink_smoothie: { name: '冰沙摊', cost: 180, description: '水果冰沙', category: 'food' },
  drink_coffee: { name: '咖啡摊', cost: 180, description: '咖啡与浓缩咖啡', category: 'food' },
  drink_slushie: { name: '冰沙摊', cost: 150, description: '冰冻沙冰', category: 'food' },
  // Food - Snacks
  snack_popcorn: { name: '爆米花摊', cost: 180, description: '售卖爆米花', category: 'food' },
  snack_nachos: { name: '玉米片摊', cost: 200, description: '售卖玉米片', category: 'food' },
  snack_pizza: { name: '披萨摊', cost: 250, description: '售卖披萨', category: 'food' },
  snack_cookies: { name: '曲奇摊', cost: 150, description: '新鲜烘焙曲奇', category: 'food' },
  snack_donuts: { name: '甜甜圈摊', cost: 180, description: '售卖甜甜圈', category: 'food' },
  // Food - International
  food_tacos: { name: '塔可摊', cost: 220, description: '售卖塔可', category: 'food' },
  food_noodles: { name: '面摊', cost: 220, description: '亚洲面食', category: 'food' },
  food_kebab: { name: '烤肉串摊', cost: 220, description: '烤串', category: 'food' },
  food_crepes: { name: '可丽饼摊', cost: 200, description: '法式可丽饼', category: 'food' },
  food_waffles: { name: '华夫饼摊', cost: 200, description: '比利时华夫饼', category: 'food' },
  // Food - Themed Carts
  cart_pirate: { name: '海盗餐车', cost: 300, description: '海盗主题餐车', category: 'food' },
  cart_space: { name: '太空餐车', cost: 300, description: '太空主题餐车', category: 'food' },
  cart_medieval: { name: '中世纪餐车', cost: 300, description: '中世纪主题餐车', category: 'food' },
  cart_western: { name: '西部餐车', cost: 300, description: '西部主题餐车', category: 'food' },
  cart_tropical: { name: '热带餐车', cost: 300, description: '热带主题餐车', category: 'food' },
  
  // Shops - Gift shops
  shop_souvenir: { name: '纪念品店', cost: 400, description: '售卖纪念品', category: 'shops' },
  shop_emporium: { name: '大型商场', cost: 600, description: '大型礼品店', category: 'shops' },
  shop_photo: { name: '照相馆', cost: 300, description: '乘骑照片售卖', category: 'shops' },
  shop_ticket: { name: '售票亭', cost: 200, description: '门票销售', category: 'shops' },
  shop_collectibles: { name: '收藏品', cost: 450, description: '售卖收藏品', category: 'shops' },
  // Shops - Toy shops
  shop_toys: { name: '玩具店', cost: 350, description: '售卖玩具与毛绒', category: 'shops' },
  shop_plush: { name: '毛绒玩具店', cost: 350, description: '毛绒玩具', category: 'shops' },
  shop_apparel: { name: '服装店', cost: 400, description: '园区服装', category: 'shops' },
  shop_bricks: { name: '积木店', cost: 400, description: '积木玩具', category: 'shops' },
  shop_rc: { name: '遥控玩具店', cost: 350, description: '遥控玩具', category: 'shops' },
  // Shops - Candy
  shop_candy: { name: '糖果店', cost: 350, description: '售卖糖果', category: 'shops' },
  shop_fudge: { name: '软糖店', cost: 350, description: '新鲜软糖', category: 'shops' },
  shop_jewelry: { name: '珠宝店', cost: 400, description: '仿真首饰', category: 'shops' },
  shop_popcorn_shop: { name: '爆米花店', cost: 300, description: '美味爆米花', category: 'shops' },
  shop_soda_fountain: { name: '汽水机', cost: 350, description: '复古汽水店', category: 'shops' },
  // Shops - Games
  game_ring_toss: { name: '套圈', cost: 250, description: '套圈游戏', category: 'shops' },
  game_balloon: { name: '气球爆破', cost: 250, description: '气球飞镖', category: 'shops' },
  game_shooting: { name: '射击场', cost: 300, description: '射击靶', category: 'shops' },
  game_darts: { name: '飞镖游戏', cost: 250, description: '投飞镖', category: 'shops' },
  game_basketball: { name: '投篮游戏', cost: 300, description: '篮球游戏', category: 'shops' },
  // Shops - Entertainment
  arcade_building: { name: '电玩城', cost: 500, description: '电子游戏厅', category: 'shops' },
  vr_experience: { name: 'VR 体验', cost: 600, description: '虚拟现实', category: 'shops' },
  photo_booth: { name: '拍照亭', cost: 200, description: '即时成像', category: 'shops' },
  caricature: { name: '漫画肖像摊', cost: 150, description: '人像绘画', category: 'shops' },
  face_paint: { name: '面部彩绘', cost: 150, description: '面部彩绘亭', category: 'shops' },
  // Shops - Services
  restroom: { name: '洗手间', cost: 300, description: '游客洗手间', category: 'shops' },
  first_aid: { name: '急救站', cost: 400, description: '医疗站', category: 'shops' },
  lockers: { name: '储物柜', cost: 350, description: '储物柜', category: 'shops' },
  stroller_rental: { name: '婴儿车租赁', cost: 250, description: '婴儿车租赁', category: 'shops' },
  atm: { name: '自动取款机', cost: 150, description: '取款机', category: 'shops' },
  
  // Rides Small - Kiddie
  ride_kiddie_coaster: { name: '儿童过山车', cost: 3000, description: '迷你过山车', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_kiddie_train: { name: '儿童小火车', cost: 2500, description: '小型火车', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_kiddie_planes: { name: '儿童飞机', cost: 2500, description: '飞行飞机', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_kiddie_boats: { name: '儿童游船', cost: 2500, description: '儿童游船', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_kiddie_cars: { name: '儿童赛车', cost: 2500, description: '儿童赛车', category: 'rides_small', size: { width: 2, height: 2 } },
  // Rides Small - Spinning
  ride_teacups: { name: '旋转茶杯', cost: 4000, description: '旋转茶杯', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_scrambler: { name: '旋转飞椅', cost: 4500, description: '旋转飞椅', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_tilt_a_whirl: { name: '旋转陀螺', cost: 4500, description: '倾斜旋转机', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_spinning_apples: { name: '旋转苹果', cost: 4000, description: '苹果篮旋转', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_whirlwind: { name: '旋风', cost: 5000, description: '高速旋转机', category: 'rides_small', size: { width: 2, height: 2 } },
  // Rides Small - Classic
  ride_carousel: { name: '旋转木马', cost: 5000, description: '经典旋转木马', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_antique_cars: { name: '老爷车', cost: 4500, description: '老爷车', category: 'rides_small', size: { width: 3, height: 2 } },
  ride_monorail_car: { name: '单轨列车', cost: 6000, description: '单轨车厢', category: 'rides_small', size: { width: 2, height: 1 } },
  ride_sky_ride_car: { name: '空中缆车', cost: 5000, description: '缆车', category: 'rides_small', size: { width: 2, height: 1 } },
  ride_train_car: { name: '园区小火车', cost: 5000, description: '蒸汽小火车', category: 'rides_small', size: { width: 2, height: 1 } },
  // Rides Small - Driving/Theater
  ride_bumper_cars: { name: '碰碰车', cost: 6000, description: '经典碰碰车', category: 'rides_small', size: { width: 3, height: 2 } },
  ride_go_karts: { name: '卡丁车', cost: 8000, description: '竞速卡丁车', category: 'rides_small', size: { width: 4, height: 3 } },
  ride_simulator: { name: '动感模拟器', cost: 8000, description: '飞行模拟器', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_motion_theater: { name: '3D 影院', cost: 7000, description: '3D 电影体验', category: 'rides_small', size: { width: 3, height: 2 } },
  ride_4d_theater: { name: '4D 影院', cost: 9000, description: '4D 电影体验', category: 'rides_small', size: { width: 3, height: 2 } },
  // Rides Small - Water
  ride_bumper_boats: { name: '碰碰船', cost: 5000, description: '水上碰碰船', category: 'rides_small', size: { width: 3, height: 2 } },
  ride_paddle_boats: { name: '脚踏船', cost: 4000, description: '脚踏船', category: 'rides_small', size: { width: 3, height: 2 } },
  ride_lazy_river: { name: '漂流河', cost: 8000, description: '漂流河', category: 'rides_small', size: { width: 3, height: 2 } },
  ride_water_play: { name: '水上乐园', cost: 6000, description: '戏水区', category: 'rides_small', size: { width: 3, height: 3 } },
  ride_splash_zone: { name: '溅水区', cost: 5000, description: '喷泉戏水区', category: 'rides_small', size: { width: 2, height: 2 } },
  // Rides Small - Dark Rides
  ride_haunted_house: { name: '鬼屋', cost: 10000, description: '惊悚暗黑乘骑', category: 'rides_small', size: { width: 3, height: 3 } },
  ride_ghost_train: { name: '幽灵列车', cost: 9000, description: '惊悚列车', category: 'rides_small', size: { width: 3, height: 3 } },
  ride_dark_ride: { name: '暗黑乘骑', cost: 8000, description: '主题暗黑乘骑', category: 'rides_small', size: { width: 3, height: 3 } },
  ride_tunnel: { name: '隧道乘骑', cost: 6000, description: '矿山隧道乘骑', category: 'rides_small', size: { width: 2, height: 2 } },
  ride_themed_facade: { name: '城堡门面', cost: 10000, description: '主题城堡入口', category: 'rides_small', size: { width: 3, height: 3 } },
  
  // Rides Large - Ferris Wheels
  ride_ferris_classic: { name: '经典摩天轮', cost: 12000, description: '传统摩天轮', category: 'rides_large', size: { width: 3, height: 3 } },
  ride_ferris_modern: { name: '现代摩天轮', cost: 15000, description: '现代观景摩天轮', category: 'rides_large', size: { width: 3, height: 3 } },
  ride_ferris_observation: { name: '观景摩天轮', cost: 20000, description: '巨型观景摩天轮', category: 'rides_large', size: { width: 4, height: 4 } },
  ride_ferris_double: { name: '双摩天轮', cost: 18000, description: '双联摩天轮', category: 'rides_large', size: { width: 3, height: 3 } },
  ride_ferris_led: { name: 'LED 摩天轮', cost: 22000, description: '发光摩天轮', category: 'rides_large', size: { width: 3, height: 3 } },
  // Rides Large - Drop/Tower
  ride_drop_tower: { name: '跳楼机', cost: 20000, description: '惊险跌落乘骑', category: 'rides_large', size: { width: 2, height: 2 } },
  ride_space_shot: { name: '太空弹射', cost: 18000, description: '弹射塔', category: 'rides_large', size: { width: 2, height: 2 } },
  ride_observation_tower: { name: '观景塔', cost: 15000, description: '观景塔', category: 'rides_large', size: { width: 2, height: 2 } },
  ride_sky_swing: { name: '空中秋千', cost: 16000, description: '高空秋千', category: 'rides_large', size: { width: 2, height: 2 } },
  ride_star_flyer: { name: '星际飞椅', cost: 18000, description: '旋转塔式秋千', category: 'rides_large', size: { width: 2, height: 2 } },
  // Rides Large - Swing
  ride_swing_ride: { name: '秋千', cost: 12000, description: '飞行秋千', category: 'rides_large', size: { width: 3, height: 3 } },
  ride_wave_swinger: { name: '波浪飞椅', cost: 14000, description: '倾斜秋千', category: 'rides_large', size: { width: 3, height: 3 } },
  ride_flying_scooters: { name: '飞行滑板', cost: 10000, description: '受控摆动', category: 'rides_large', size: { width: 2, height: 2 } },
  ride_enterprise: { name: '旋转飞盘', cost: 15000, description: '旋转轮盘', category: 'rides_large', size: { width: 3, height: 3 } },
  ride_loop_o_plane: { name: '环形飞机', cost: 12000, description: '回环乘骑', category: 'rides_large', size: { width: 2, height: 2 } },
  // Rides Large - Thrill
  ride_top_spin: { name: '翻转陀螺', cost: 16000, description: '翻转乘骑', category: 'rides_large', size: { width: 2, height: 2 } },
  ride_frisbee: { name: '飞盘转椅', cost: 18000, description: '巨型摆锤', category: 'rides_large', size: { width: 3, height: 2 } },
  ride_afterburner: { name: '烈焰翻滚', cost: 17000, description: '旋转回环', category: 'rides_large', size: { width: 2, height: 2 } },
  ride_inversion: { name: '倒转飞车', cost: 20000, description: '翻转刺激', category: 'rides_large', size: { width: 2, height: 2 } },
  ride_meteorite: { name: '陨石', cost: 15000, description: '旋转圆盘', category: 'rides_large', size: { width: 2, height: 2 } },
  // Rides Large - Transport/Water
  ride_log_flume: { name: '激流勇进', cost: 25000, description: '溅水乘骑', category: 'rides_large', size: { width: 3, height: 3 } },
  ride_rapids: { name: '漂流河', cost: 28000, description: '激流勇进', category: 'rides_large', size: { width: 3, height: 3 } },
  ride_train_station: { name: '火车站', cost: 8000, description: '园区火车站', category: 'rides_large', size: { width: 3, height: 2 } },
  ride_monorail_station: { name: '单轨车站', cost: 10000, description: '单轨车站', category: 'rides_large', size: { width: 3, height: 2 } },
  ride_chairlift: { name: '缆椅', cost: 8000, description: '空中缆车塔', category: 'rides_large', size: { width: 2, height: 2 } },
  // Rides Large - Shows
  show_4d: { name: '4D 表演', cost: 12000, description: '4D 影院建筑', category: 'rides_large', size: { width: 3, height: 3 } },
  show_stunt: { name: '特技表演', cost: 15000, description: '特技表演场', category: 'rides_large', size: { width: 3, height: 3 } },
  show_dolphin: { name: '海豚表演', cost: 20000, description: '海洋表演场', category: 'rides_large', size: { width: 4, height: 4 } },
  show_amphitheater: { name: '露天剧场', cost: 18000, description: '露天剧场', category: 'rides_large', size: { width: 4, height: 4 } },
  show_parade_float: { name: '巡游花车', cost: 8000, description: '巡游展示', category: 'rides_large', size: { width: 2, height: 2 } },
  
  // Infrastructure
  park_entrance: { name: '乐园入口', cost: 1000, description: '乐园主入口', category: 'infrastructure', size: { width: 3, height: 1 } },
  staff_building: { name: '员工楼', cost: 500, description: '员工设施', category: 'infrastructure', size: { width: 2, height: 2 } },
};

// =============================================================================
// TILE TYPE
// =============================================================================

export interface Tile {
  x: number;
  y: number;
  terrain: 'grass' | 'water' | 'sand' | 'rock';
  building: Building;
  path: boolean;
  queue: boolean;
  queueRideId: string | null;
  hasCoasterTrack: boolean;
  coasterTrackId: string | null;
  trackPiece: TrackPiece | null;
  elevation: number; // For terrain height
}

// =============================================================================
// NOTIFICATION TYPE
// =============================================================================

export interface Notification {
  id: string;
  title: string;
  description: string;
  icon: 'info' | 'warning' | 'success' | 'error' | 'guest' | 'ride' | 'money';
  timestamp: number;
  tileX?: number;
  tileY?: number;
}

// =============================================================================
// GAME STATE
// =============================================================================

export interface GameState {
  id: string;
  
  // Grid
  grid: Tile[][];
  gridSize: number;
  
  // Time
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  tick: number;
  speed: 0 | 1 | 2 | 3;
  
  // Weather
  weather: WeatherState;
  
  // Park
  settings: ParkSettings;
  stats: ParkStats;
  finances: ParkFinances;
  
  // Entities
  guests: Guest[];
  staff: Staff[];
  coasters: Coaster[];
  
  // UI State
  selectedTool: Tool;
  activePanel: 'none' | 'finances' | 'guests' | 'rides' | 'staff' | 'settings';
  notifications: Notification[];
  
  // Active coaster building (if any)
  buildingCoasterId: string | null;
  buildingCoasterPath: { x: number; y: number }[];
  buildingCoasterHeight: number;
  buildingCoasterLastDirection: TrackDirection | null;
  buildingCoasterType: CoasterType | null; // The type of coaster currently being built
  
  // Version for save compatibility
  gameVersion: number;
}

// =============================================================================
// DEFAULT BUILDING
// =============================================================================

export function createEmptyBuilding(): Building {
  return {
    type: 'empty',
    level: 0,
    variant: 0,
    excitement: 0,
    intensity: 0,
    nausea: 0,
    capacity: 0,
    cycleTime: 0,
    price: 0,
    operating: false,
    broken: false,
    age: 0,
    constructionProgress: 100,
  };
}

// =============================================================================
// DEFAULT TILE
// =============================================================================

export function createEmptyTile(x: number, y: number): Tile {
  return {
    x,
    y,
    terrain: 'grass',
    building: createEmptyBuilding(),
    path: false,
    queue: false,
    queueRideId: null,
    hasCoasterTrack: false,
    coasterTrackId: null,
    trackPiece: null,
    elevation: 0,
  };
}
