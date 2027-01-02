# Skyline 建筑对照表

独立模型包，尚未写入游戏主注册表。每类一款，图集坐标从 0 开始。三角面为未镜像、关门状态。字节数、门槛坐标与复现原图所用的采样位置见 [coverage.json](coverage.json)。

| 建筑 | 类型 | 进度 | 占地 | 图集 (行, 列) | 近景 | 远景 | 特征与来源 |
|---|---|---|---|---|---:|---:|---|
| 流线扭曲高塔 | `twisted_tower` | 精建 | 2×2 | landmark-modern (2, 1) | 10832 | 1160 | 三叶扭转玻璃体、外骨架、收束冠顶 |
| 垂直花园公寓塔 | `vertical_garden_tower` | 精建 | 2×2 | landmark-new1 (0, 0) | 8948 | 1800 | 砖柱、角阳台、双层退台、屋顶庭园 |
| 装饰艺术摩天楼 | `art_deco_tower` | 精建 | 2×2 | landmark-dense (1, 3) | 7612 | 956 | 六段石砌退台、竖窗带、尖顶、扇形金饰 |
| 环形生态摩天楼 | `eco_ring_tower` | 精建 | 2×2 | landmark-dense (1, 4) | 12656 | 1512 | 曲线中庭、环廊、空中花园 |
| 空中花园双塔 | `sky_garden_towers` | 精建 | 2×2 | landmark-dense (0, 0) | 10784 | 1632 | 高低双塔、拱底、阶梯花园、连桥 |
| 玻璃天际公寓 | `sky_residence_tower` | 精建 | 2×2 | landmark-water1 (0, 4) | 7092 | 1388 | 双面凹槽阳台、玻璃角窗、设备层 |
| 云端中心写字楼 | `sky_office_tower` | 精建 | 2×2 | landmark-water1 (1, 3) | 4660 | 812 | 竖向石框、凸出玻璃中轴、机电顶层 |
| 帝都酒店大厦 | `grand_hotel_tower` | 精建 | 2×2 | landmark-dense (3, 4) | 4588 | 816 | 错层双翼、蓝玻璃塔芯、落客雨棚 |
| 垂直森林塔 | `vertical_forest_tower` | 复用 | 2×2 | landmark-dense (0, 1) | 12892 | 1964 | 同格原图。直接复用 realisticAssets/residences.ts 的 dense:0:1 |
| 钟楼会堂 | `clock_tower_hall` | 精建 | 2×2 | landmark-water1 (3, 0) | 8737 | 1801 | 四面钟盘、百叶钟室、四坡屋顶与柱廊 |
| 城市大剧院 | `grand_theater` | 精建 | 2×2 | landmark-water1 (4, 0) | 10656 | 1246 | 砖券窗、红铜桶拱、双尖塔、门廊灯带 |
| 城市法院 | `city_courthouse` | 精建 | 2×2 | landmark-water1 (3, 1) | 7633 | 1337 | 凹槽式石柱、三角山花、中央步道 |
| 穹顶科技馆 | `science_dome` | 精建 | 2×2 | landmark-water1 (2, 4) | 6278 | 956 | 网肋玻璃穹顶、双翼与拱廊 |
| 海洋水族馆 | `aquarium_house` | 精建 | 2×2 | landmark-water1 (4, 3) | 5538 | 1018 | 内凹水幕展窗、鱼群、广场鱼雕水池 |
| 城市动物园 | `city_zoo` | 基础 | 2×2 | landmark-water1 (4, 2) | 8046 | 1386 | 弧形拱门、双围场、兽舍与简化动物 |
| 低层写字楼 | `office_low` | 精建 | 2×2 | dense (3, 3) | 6544 | 1232 | H 型办公庭院、成对边翼、种植平台 |
| 高层写字楼 | `office_high` | 精建 | 2×2 | normal (0, 1) | 4684 | 736 | 横向楼层带、中央玻璃凸窗、楼顶停机坪 |
| 玻璃办公楼 | `glass_office` | 精建 | 2×2 | landmark-water1 (1, 2) | 3076 | 484 | 通长窗、悬挑雨棚、屋顶冷却机 |
| 购物中心 | `mall` | 精建 | 3×3 | dense (3, 1) | 5090 | 822 | 玻璃拱顶、通高商业中庭、侧翼橱窗 |
| 街区购物广场 | `neighborhood_mall` | 精建 | 2×2 | landmark-water1 (1, 4) | 3806 | 678 | 退进双翼、中庭采光顶、门前广场 |
| 卫星站 | `satellite_station` | 精建 | 1×1 | infrastructure (1, 0) | 2328 | 720 | 砖房、倾斜抛物面反射器、馈源支架 |
| 科研中心 | `research_lab` | 精建 | 1×1 | infrastructure (1, 1) | 3046 | 870 | L 形实验楼、双天线、玻璃温室 |
| 数据中心 | `data_center` | 精建 | 1×1 | infrastructure (1, 2) | 2650 | 770 | 双风机、架空光伏板、拱形天窗 |
| 创新研发中心 | `tech_campus` | 精建 | 2×2 | landmark-water1 (3, 2) | 8112 | 888 | 砖砌实验楼、拉杆玻璃中庭、玻璃雨棚 |
| 未来都市 | `future_city` | 基础 | 2×2 | infrastructure (1, 4) | 4044 | 1084 | 弧形实验楼、环形反应堆与发光标牌 |
| 高科技园区 | `high_tech_complex` | 基础 | 2×2 | infrastructure (5, 4) | 4880 | 1620 | 反应塔群、玻璃隔栅、雷达机房 |
| 航天中心 | `space_program` | 精建 | 3×3 | normal (2, 4) | 8132 | 1672 | 多级火箭、助推器、桁架发射塔与高架平台 |
| 航天展馆 | `space_exhibition` | 精建 | 2×2 | landmark-new1 (2, 4) | 5132 | 1364 | 展箭、对向拱棚、装配间与入口票亭 |
| 星光影城 | `star_cinema` | 精建 | 2×2 | landmark-water1 (4, 1) | 3354 | 754 | 弧形灯箱、星形浮雕、复古红金竖翼 |
| 老牌百货公司 | `grand_department_store` | 精建 | 2×2 | landmark-water1 (1, 1) | 3132 | 444 | 木饰面中轴、橱窗陈列、巨型石材面板 |
| 泳池度假酒店 | `pool_resort` | 精建 | 2×2 | landmark-dense (1, 2) | 5060 | 1316 | 双阳台翼楼、露天泳池、遮阳休闲区 |
| 街区电影院 | `retro_cinema` | 精建 | 1×1 | landmark-shops (2, 0) | 2248 | 484 | 彩色竖向灯条、凸出字牌、街灯 |
| 冲浪用品店 | `surf_shop` | 精建 | 1×1 | landmark-shops (2, 1) | 2145 | 621 | 木屋、烟囱、前廊与三色冲浪板 |
| 泡泡咖啡馆 | `bubble_cafe` | 基础 | 1×1 | landmark-shops (2, 2) | 3148 | 1028 | 四瓣粉蓝穹顶、中央甜筒造型 |
| 复古快餐厅 | `retro_diner` | 精建 | 1×1 | landmark-shops (2, 3) | 2628 | 1192 | 镀铬车厢、圆角窗、红白腰线 |
| 木梁客栈 | `timber_inn` | 精建 | 1×1 | landmark-shops (2, 4) | 4023 | 1579 | 交叉坡屋面、外露斜撑与桶箍 |
| 霓虹街机厅 | `neon_arcade` | 基础 | 1×1 | landmark-shops (3, 3) | 2152 | 1092 | 大型街机造型、手柄和座椅、霓虹射线 |
