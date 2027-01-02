# 交通和滨水资产覆盖对照

本表按建造类型去重。38 款均有独立可烘焙几何，35 款精建，3 款基础，0 款沿用整模，0 款尚缺。全部条目已在三维模型注册层核对。最后一列列出可通行的区域和动态行为，行人出行仍取决于道路、班次和目的地调度。

精建表示主体、近景构件、材质和远景简化均已制作。基础表示轮廓和主要构件已完成，仍有水岸细节简化。评级来自本次目视检查。几何三角形数按默认未镜像、关门状态计算，表中图集从零计行列。实际全路径和缓冲区大小见 [audit.json](../../../public/assets/isocity-packs/transport/audit.json)。图序与白天、夜间和远景总览一致。

| 序号 | 类型 | 模型 | 状态 | 占地 | 近景 / 远景 | 图集 [行,列] 或绘制源 | 已制作内容与边界 | 游戏通行范围 |
|---|---|---|---|---|---|---|---|---|
| 1 | `bus_stop` | 蓝标公交候车亭 | 精建 | 1×1 | 740 / 228 | sprites_transit.webp [0,0] | 候车顶棚、线路图、木座、站牌和路缘警示砖 | 候车区、走向公交车门和下车 |
| 2 | `bus_terminal` | 三跨公交总站 | 精建 | 2×2 | 2554 / 722 | sprites_red_water1.webp [5,2] | 三跨通车库、到站灯箱、售票厅开门、站前人行线 | 售票厅、三跨公交车位、回库再发 |
| 3 | `subway_station` | 铸铁绿灯地铁口 | 精建 | 1×1 | 1768 / 670 | sprites_red_water_new.webp [5,1] | 绿铸铁栏杆、球灯、下行踏步、地下闸机、站台和轨道 | 从梯底下到站厅，步行至黄线前，实际列车停站、乘客上下车 |
| 4 | `rail_station` | 玻璃拱顶火车站 | 精建 | 2×2 | 7008 / 1056 | sprites_red_water_new_stations.webp [0,0] | 石质山墙、扇窗、时钟、钢拱列车棚，采用站图集首格 | 穿门到外侧站台、候车、上下车 |
| 5 | `grand_rail_terminal` | 中央高铁总站 | 精建 | 2×2 | 7264 / 812 | sprites_red_water1.webp [5,1] | 三座拱棚、双通道、候车席和站台设备 | 外侧站台候车和上下车 |
| 6 | `airport` | 民航机场 | 精建 | 4×4 | 5200 / 978 | sprites_red_water_new.webp [5,0] | 塔台、廊桥、机坪、跑道及进场灯，飞行锚点固定 | 从柜台进入客舱，单程旅客登机，舷窗与离港航班同步 |
| 7 | `rail_station_elevated` | 高架普速站 | 精建 | 1×1 | 2780 / 748 | transport/rail.ts#elevated | 蓝色带、双坡棚、双站台、落地梯及跨路版 | 站外梯、跨路角部升降通道、站台换乘 |
| 8 | `hsr_station_elevated` | 高架高铁站 | 精建 | 1×1 | 3524 / 772 | transport/rail.ts#elevated | 红色带、全跨弧面玻璃棚、双站台、落地梯及跨路版 | 站外梯、跨路角部升降通道、站台换乘 |
| 9 | `parking_lot` | 路边停车场 | 精建 | 1×1 | 652 / 316 | sprites_parking.webp [0,0] | 双排划线、车挡、场灯和停车标牌 | 中间车道、6 个可视车位 |
| 10 | `parking_lot_eco` | 树阵生态停车场 | 精建 | 2×2 | 2704 / 736 | sprites_parking.webp [0,1] | 透水铺装、树阵和双排车挡 | 中间车道、16 个可视车位 |
| 11 | `parking_garage` | 三层坡道停车楼 | 精建 | 2×2 | 3984 / 816 | sprites_parking.webp [0,2] | 敞开楼层、交替坡道、护栏及屋面停车区 | 三段坡道、6 个屋顶可视车位，可步行循坡上楼 |
| 12 | `parking_underground` | 地下停车广场 | 精建 | 2×2 | 1770 / 542 | sprites_parking.webp [0,3] | 挡墙与坡道、升降厅、B1 管线、标线、轮挡和立柱 | 电梯口进入 B1，经斑马线观察 4 个地下车位，车辆双向通行 |
| 13 | `ev_charging_lot` | 充电停车场 | 精建 | 2×2 | 2264 / 416 | sprites_parking.webp [0,4] | 独立充电桩、接头、弯线和配电箱 | 中间车道、12 个可视车位，充电枪为静态 |
| 14 | `park_and_ride` | 换乘停车场 | 精建 | 2×2 | 1372 / 816 | sprites_parking.webp [1,0] | 换乘棚、值班室、站牌和人行线 | 中间车道、16 个可视车位 |
| 15 | `bike_parking` | 双排自行车棚 | 精建 | 1×1 | 3064 / 308 | sprites_parking.webp [1,1] | 双排棚、锁架、单车和导向标识 | 可走到车架前，棚内单车为陈列 |
| 16 | `parking_tower` | 自动升降车库 | 精建 | 1×1 | 1132 / 556 | sprites_parking.webp [1,2] | 分层存取舱、升降井、地面入库口和导轨 | 车辆驶入机房后转为隐藏占位，3 个内部名额，未模拟逐层升降 |
| 17 | `container_port` | 双吊机集装箱港 | 精建 | 2×2 | 6882 / 938 | sprites_red_water1.webp [5,0] | 双龙门吊、钢索吊具、箱门及货车通道，无静态货轮 | 货车出库、配送、返港，步行走侧带 |
| 18 | `cargo_wharf` | 内港装卸码头 | 精建 | 2×2 | 5962 / 914 | sprites_red_water_new_dense.webp [4,3] | 内港、双侧吊机、辅吊和岸边系船柱 | 货车出库、配送、返港，步行走侧带 |
| 19 | `lighthouse` | 礁岸灯塔 | 精建 | 1×1 | 3292 / 956 | city/waterfront.webp [0,4] | 锥形红白塔、内外墙、开门、环廊与灯室 | 门前石阶、塔底爬梯与上层环廊，可绕透镜行走，访客上塔观景 |
| 20 | `pier_wood` | 系泊木栈桥 | 精建 | 1×1 | 1248 / 96 | city/waterfront.webp [0,0] | 绳缆、桩帽、托梁及拼木面 | 步行至栈桥前端 |
| 21 | `dock_floating` | 轮胎护舷浮码头 | 精建 | 1×1 | 2548 / 568 | city/waterfront.webp [0,1] | 浮箱、轮胎护舷和盘绳 | 搭板连到浮台 |
| 22 | `sailboat_mooring` | 帆船泊位 | 精建 | 1×1 | 1726 / 382 | city/waterfront.webp [0,2] | 分段船壳、主帆、前帆和系泊绳 | 沿泊位侧桥参观，帆船静态 |
| 23 | `speedboat_jetty` | 快艇泊位 | 精建 | 1×1 | 1624 / 340 | city/waterfront.webp [0,3] | 船舱、挡风窗、桅灯、舷栏及靠泊台 | 沿泊位侧桥参观，快艇静态 |
| 24 | `boardwalk_wood` | 木板栈道 | 精建 | 1×1 | 1076 / 248 | city/waterfront.webp [1,0] | 双侧栏杆、支撑桩、栈面和植被 | 栈道中间通行 |
| 25 | `viewing_deck` | 临水观景台 | 精建 | 1×1 | 1460 / 440 | city/waterfront.webp [1,1] | 前梯、木栏、长椅和临水平台 | 沿台阶登上观景平台 |
| 26 | `water_steps` | 亲水石阶 | 基础 | 1×1 | 656 / 464 | city/waterfront.webp [1,2] | 石材踏步、压顶和近水石块，水面为地块内衬 | 上下两段石阶，抵达近水台阶 |
| 27 | `gazebo_waterfront` | 铜绿顶凉亭 | 精建 | 1×1 | 2452 / 844 | city/waterfront.webp [1,3] | 八角挑檐、铜绿瓦、柱座、吊灯和木凳 | 从柱间进入亭中 |
| 28 | `lifeguard_tower` | 木构救生塔 | 精建 | 1×1 | 1648 / 658 | city/waterfront.webp [1,4] | 外倾木柱、斜撑、救生圈、旗和登塔梯 | 爬梯至观察平台 |
| 29 | `beach_umbrella` | 彩篷沙滩躺椅 | 精建 | 1×1 | 4868 / 580 | city/waterfront.webp [2,0] | 分色伞面、伞骨及一对斜背躺椅 | 走入两张躺椅之间 |
| 30 | `swan_pedal_boat` | 天鹅脚踏船 | 精建 | 1×1 | 1160 / 560 | city/waterfront.webp [2,1] | 曲颈、翼板、双座和脚踏 | 仅登上侧边浮台，脚踏船静态 |
| 31 | `kayak_rack` | 三艇木架 | 精建 | 1×1 | 2080 / 1168 | city/waterfront.webp [2,2] | 三色尖艏船壳、座舱、桨及支架 | 走到艇架前缘 |
| 32 | `seafood_shack` | 渔港海鲜摊 | 精建 | 1×1 | 1860 / 668 | city/waterfront.webp [2,3] | 条纹雨篷、木墙、陈列架和货箱 | 步行至摊前 |
| 33 | `waterfront_cafe` | 滨水咖啡露台 | 精建 | 1×1 | 7564 / 1204 | city/waterfront.webp [2,4] | 条纹伞、杯碟桌椅、花盆和挡栏 | 步行至露台桌边 |
| 34 | `marina_docks_small` | 游艇码头 | 精建 | 2×2 | 4488 / 764 | sprites_red_water_new_parks.webp [4,0] | 三条指形栈桥、两艘艇及两处空泊位 | 指形桥、真实游船接客、随船往返 |
| 35 | `pier_large` | 丁字栈桥 | 精建 | 1×1 | 1168 / 144 | sprites_red_water_new_parks.webp [4,1] | 丁字栈桥、护舷和水中桩梁 | 栈桥、真实游船接客、随船往返 |
| 36 | `dune_beach` | 草丛沙丘 | 基础 | 1×1 | 3436 / 332 | sprites_red_water_new_parks.webp [4,2] | 起伏沙面、湿砂和草丛，未模拟浪花 | 沿沙丘小径至水边 |
| 37 | `weathered_pier` | 旧栈桥遗址 | 基础 | 1×1 | 1500 / 312 | sprites_red_water_new_parks.webp [4,3] | 断木、残桩、护栏和散板，碎片为静态 | 西侧完整通道，断板区禁止踏入 |
| 38 | `sailing_museum` | 古帆船博物馆 | 精建 | 2×2 | 3216 / 826 | city/rides_large.webp [5,4] | 三桅帆装、舷窗、艉楼、登船梯和栈桥 | 经栈桥和登船梯到船舷，展船静态 |

普通火车站取 `station [0,0]`。其余 29 个普通站美术变体没有额外制作。高架站由 [rail.ts](../../../src/components/game/roam/assetPacks/transport/rail.ts) 的 `elevated` 函数建模。普速站和高铁站分别使用蓝色和红色标识。

[四处新增空间的游戏镜头](../../../public/assets/isocity-packs/transport/rooms.webp)按需绘制。表中常驻模型面数不计入单独加载的室内几何。B1 为 3,514 个三角形，地铁站厅与站台为 3,768 个，列车和两组车门合计 1,188 个，客舱为 7,708 个。灯塔环廊随塔体绘制。
