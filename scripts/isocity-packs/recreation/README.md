# IsoCity 公园、体育场馆与水景

本组 67 款模型已可通过主游戏的 `modelFor` 选取。66 款可成为市民的休闲目的地，公园大门 `park_gate` 保持通行，不派发停留活动。按原图单独制作场地、主体结构和近景细节的精建款有 65 项，基础款有 2 项，整款复用 0 项，缺项 0 项。各款共享参数化构件、Sculpt、bake 与 createRealisticMaterial。树木使用已有的 Sculpt.tree。

[源码入口](../../../src/components/game/roam/assetPacks/recreation/index.ts) · [逐项活动、图集与成本](./COVERAGE.md) · [机读结果](../../../public/assets/isocity-packs/recreation/coverage.json)

## 全城步行视角复核

[打开离线对照页](../../../public/assets/isocity-packs/recreation/walk-review.html) · [逐项报告](WALK_SCALE.md) · [设施使用画面](../../../public/assets/isocity-packs/recreation/walk-use.webp)

对照页含 12 组开工和本轮画面，可按名称、用途或模型编号查询 447 条记录。新一轮使用独立的 [开工模型基线](walkStart.json) 和 [座位、路径基线](walkStartVisits.json)。旧的 CITY_SCALE 表保留上轮口径。

## 看市民游玩

- [摩天轮完整行程，13.8 秒，6 倍速](../../../public/assets/isocity-packs/recreation/journey.mp4) 记录同一位住户离家、步行、进场、登舱、乘坐一圈、下舱和返家。[测试城](./journey.ts) 只设一户有人的住宅和一个可选目的地，固定随机数并关闭其他出行。市民由游戏出行调度器生成。[录像脚本](./film.ts) 调用主游戏的场景层与人物渲染层，用独立镜头拍摄，不读取用户存档。
- [独立交互预览](../../../public/assets/isocity-packs/recreation/index.html) 可在支持 WebGL 2 的浏览器离线打开。右下角显示原图，默认跟拍篮球场的示例市民。可切换市民、暂停或拖动进度观察行程，关闭“市民体验”后可查看静态模型和门洞。支持旋转、缩放、平移、街面、俯视、背面、镜像、夜间和远景。网址末尾加 `#ferris_wheel` 可直达摩天轮。预览使用指定的示例人物，便于重复检查不同动作。
- 主游戏中，已完工且接通道路的场地可由市民自主选择。进入三维漫游靠近设施，或跟拍正在前往场地的市民，即可观察活动。是否有访客取决于出行调度和天气。

| 白天模型 | 多角度抽样 |
|---|---|
| [体育场馆与球场 15 项](../../../public/assets/isocity-packs/recreation/sports.webp) | [市民近景 12 项](../../../public/assets/isocity-packs/recreation/visitors.webp) |
| [喷泉与水景 30 项](../../../public/assets/isocity-packs/recreation/water.webp) | [市民夜间近景 6 项](../../../public/assets/isocity-packs/recreation/after-dark.webp) |
| [公园与游乐设施 22 项](../../../public/assets/isocity-packs/recreation/parks.webp) | [夜景](../../../public/assets/isocity-packs/recreation/night.webp) · [街面与入口](../../../public/assets/isocity-packs/recreation/street.webp) · [背面、镜像与远景](../../../public/assets/isocity-packs/recreation/far.webp) |

## 比例与占地

按 **1 格 = 20 米** 建模。新建时每个工具直接使用固定占地。场地大小按实际项目确定，地块按整格向上取整，余量用于入口、缓冲区、看台或配套设施。表中球场尺寸不含外侧缓冲区。

| 场地 | 实际比赛区或器材 | 新建占地 |
|---|---|---|
| 篮球场 | 两片各 28 × 15 米，量边线内沿，篮圈上沿高 3.05 米 | 2 × 2 格 |
| 网球、红土网球、双联网球 | 双打线外沿 23.77 × 10.97 米，网带中央上沿高 0.914 米 | 2 × 2 格 |
| 露天泳池 | 25 × 20 米，8 条各宽 2.5 米的泳道 | 2 × 2 格 |
| 社区足球场、中央运动公园 | 五人制 36 × 18 米，球门净空 3 × 2 米 | 分别为 2 × 2、3 × 3 格 |
| 城市体育场、现代足球场 | 105 × 68 米，球门净空 7.32 × 2.44 米，长边设两层看台 | 6 × 6 格 |
| 美式橄榄球场 | 含达阵区 109.728 × 48.768 米 | 6 × 6 格 |
| 小型棒球场、棒球馆 | 少年场垒距 18.288 米，成人场垒距 27.432 米 | 分别为 3 × 3、6 × 6 格 |

球场中有 11 种扩地重建，双联网球场在原地块重做。全城共 38 种设施采用新地块，见 [占地表](../../../src/games/isocity/types/sports.ts)。放置、占地预览、施工、出行、蓝图、旋转、拆除和缩图使用对应的实际占地。新建时没有尺寸选项。**新尺寸与旧地块不兼容**，没有为旧存档和旧蓝图保留缩小版本，也没有修改或删除用户存档。沿用旧地图可能造成占地重叠，请在新城检验。蓝图需要包含完整地块。

### 大型设施

[机场、车站、港区、大学和游乐场](../../../public/assets/isocity-packs/recreation/large-sites.webp) · [院落与厂区](../../../public/assets/isocity-packs/recreation/yards.webp) · [交通工具等比例侧视](../../../public/assets/isocity-packs/recreation/fleet.webp) · [车船与飞机网格数据](../../../public/assets/isocity-packs/recreation/fleet.json)

前两张为分场景的 WebGL 预览，比例尺各自标注。飞机、列车和船舶为游戏渲染层生成的网格，按展示位置摆放。第三张用统一的正交相机比例，1 米对应 8 像素。均由独立脚本渲染。

| 类别 | 新地块 | 尺寸与运行条件 |
|---|---|---|
| 民航机场 | 168 × 22 格 | 3,360 × 440 米，主跑道 3,000 × 60 米，另设平行滑行道、机库和廊桥。预留连续平坦地面，沿世界 X 轴布置，南侧中央接路。地图不足 168 格时需先扩城。人口达到 2,000 人才会派出航班。 |
| 军用机场 | 132 × 18 格 | 2,640 × 360 米，跑道 2,400 × 45 米，另设停机坪、机库和塔台。 |
| 普速站、高铁总站 | 10 × 2、12 × 2 格 | 站场长 200、240 米，轨距 1.435 米，双线中心距 3.8 米。高架站在接通的直轨区段两侧延伸站台。六节地铁长 116.25 米，地下站台长 120 米。 |
| 集装箱港、内港货运码头 | 10 × 10、6 × 6 格 | 200、120 米岸线，20 英尺箱长 6.058 米，40 英尺箱长 12.192 米，共用 2.438 米宽、2.591 米高。港内留出货车通道。 |
| 七种校园 | 边长 5～10 格 | 教学楼层高 3.6 米，实训车间层高 6 米。高中和大学使用 200 米训练环道与五人制球场，其余五款使用 100 米训练环道和篮球场。训练跑道每道宽 1.22 米。 |
| 游乐设施 | 边长 3～10 格 | 迷你高尔夫设九洞。卡丁车赛道长约 509 米。小型过山车及主题公园过山车轨迹分别约 224、295 米。激流勇进和峡谷漂流的船行轨迹分别约 296、359 米。 |
| 其他园区 | 边长 5～18 格 | 监狱和军营各 100 × 100 米，装甲车辆厂 160 × 160 米，军事基地和研发园区各 140 × 140 米，动物园和航天中心各 200 × 200 米。核电站占 360 × 360 米，双冷却塔高 124 米，安全壳直径 45 米。 |

[飞机尺寸与座舱](../../../src/components/game/airframes.ts) 以 737-800、777-300ER、747-8、A380、G650 和浮筒水上飞机为参考。民航客舱按机型分别安排座位和通道，主客舱长 16.33～58.68 米。起降与滑行共用跑道坐标，单跑道同时仅调度一架。

[列车尺寸](../../../src/components/game/rollingStock.ts) 按节计算，动车车体长 25 米，普速客车 24.5 米，货车 15.5 米，地铁 19 米。间距另计。八节动车合计 203.5 米，八节普速客车 199.5 米。线路较短时减少编组节数，保持单车尺寸。侧视图中动车装有抬升的受电弓。

[支线船进出港](../../../src/components/game/portTraffic.ts) 使用 118 × 18.8 米船体，吃水 5.2 米。集装箱港临水一侧需有 8 × 8 格开阔水面与两格宽的直通外海航道，路桥占用时排除该路线。每处港口一次靠泊一艘。较窄水域使用 24.7 × 7.56 米驳船。水深和拖轮作业未单独模拟。

[街面同尺度对照](../../../public/assets/isocity-packs/recreation/street-scale.webp) 直接读取三维渲染层的可见网格。示例成年市民静立高 1.784 米，站姿眼高 1.64 米，坐姿眼高 1.32 米。轿车车身 4.50 × 1.80 米，含后视镜宽约 2.05 米，车高 1.50 米。公交车身 12 × 2.50 米，含外饰宽约 2.66 米，车高 3.20 米。停车、行驶和上下车共用相应车体或门位。

[全城逐项检查与处理](./CITY_SCALE.md) · [机读尺寸表](../../../public/assets/isocity-packs/recreation/city-scale.json) · [原始测量](./originalMetres.json)

上一轮核对了 342 种地面建筑与设施的 9 种风格映射，合计 447 条模型记录。按当时的调整内容统计，46 条扩地重建，49 条调整近景构件，两者合计涉及 85 种类型。另有 43 条只调整超远景显示，309 条保留。98 条记录的外包尺寸较首次测量有变化。表中按实际模型编号去重，不把共用的风格版本重复计数。

检查覆盖地块范围、实际外包尺寸、已声明的门洞及停车位。虚构建筑没有唯一实物原型，依据功能、场地和人体尺度设计，未逐室测绘。游戏仍允许急弯和短折返线路，整列车的动态扫掠净空未逐条线路验证。图集用于示意，实际尺寸见上方网格数据。直升机、游艇和其他未收录的交通参与者没有单独的原型测量报告。

## 市民活动与限制

- 球场支持投篮、射门、挥拍、挥棒及推杆等练习。市民还能分泳道游泳、滑板、玩滑梯或秋千、上看台助威、照料花木、散步、过桥、进屋落座。观赏水景主要提供岸边或池边停留，旱喷广场可在水柱之间穿行。
- 摩天轮、小型过山车、卡丁车、激流勇进、峡谷漂流、城市嘉年华木马、主题游乐园过山车均可乘坐。每处同时安排一名乘客，其余访客旁观。大小游乐场各有两张可动秋千。动作由市民自动完成，暂未提供玩家操控或完整多人球赛。
- 场内使用预设路线，观景塔升降简化为垂直移动。室内仅制作活动所需的入口、座位和通道，未实现通用室内寻路或人群碰撞。远景用静态设备，隐去相应乘客。
- 天使喷泉和雾泉广场为基础款，分别简化面部与手部、用分叉水柱和水滴近似雾化。水流为静态几何，水面沿用公共不透明材质。夜景由公共材质响应供电与昼夜参数。

## 已接入的代码

1. [模型清单](../../../src/components/game/roam/assetPacks/recreation/index.ts) 导出 `packId` 与只读 `designs`，每款的 `id` 为 `recreation:${type}`。公共注册层读取该清单。[图集核对](./catalogue.ts) 使用旋转前的 `selectSpriteSource`，优先取 `extraSheetId`，否则取 `variantType`。
2. `gridFinders.ts` 和 `pedestrianSystem.ts` 负责目的地与活动状态。[schedule.ts](../../../src/components/game/roam/assetPacks/recreation/schedule.ts) 使用 WeakMap 将位置分配给到访的行人。已占位置在一次访问中保持不变，满位时旁观。该模块不引入 Three.js。驾车和骑行通过 `cityLife/vehicleVisit.ts` 与 `cityLife/engine.ts` 保留原行程和车辆，下车游玩后返回原车。
3. [motion.ts](../../../src/components/game/roam/assetPacks/recreation/motion.ts) 将行程进度映射到从人行道进场、活动、原路离场的轨迹。`actors3d.ts`、`citizenModel.ts` 和 `followCamera.ts` 共用实际姿态。[animation.ts](../../../src/components/game/roam/assetPacks/recreation/animation.ts) 驱动骨架和运动器材。
4. `detailBuildings.ts`、`cityLayers.ts`、`scene.ts` 在近景更新设备实例。[machines.ts](../../../src/components/game/roam/assetPacks/recreation/machines.ts) 与乘客共用 [tracks.ts](../../../src/components/game/roam/assetPacks/recreation/tracks.ts) 和行程进度，暂停或倍速时一起变化。近景动态款的 `bake` 设置 `open: true`，绘制函数通过 `k.open` 略去动态部件的静态副本，单独烘焙展示时可关闭该选项。近远景几何按款式、镜像和状态缓存，并按实例传入供电参数。

地块以中心为原点，+Z 朝街，先沿本地 X 镜像，再绕 Y 轴旋转，最后移到地块中心与基底高程。bake 输出和 `portal` 坐标均以格为单位。城市体育场、现代足球场、棒球馆、观景塔、温室、木屋与山庄有实体门洞，宽 0.13，高 0.1525，门槛抬升 0.014。游戏中这些门洞保持开启。开放地块没有 `portal`。[audit.ts](./audit.ts) 仅在测试公共批次时为无门款补入零尺寸字段。

## 复验

在仓库根目录执行。render 和 film 使用独立的 Chrome 调试管道，支持通过 CHROME 指定可执行文件路径。film 另需 ffmpeg。脚本自行删除本组临时目录，无需启动 Next.js 或监听端口。

```sh
node scripts/isocity-packs/recreation/run.mjs walk
node scripts/isocity-packs/recreation/run.mjs walk-scene
node scripts/isocity-packs/recreation/run.mjs walk-use
node scripts/isocity-packs/recreation/run.mjs walk-batch
node scripts/isocity-packs/recreation/run.mjs walk-review
node scripts/isocity-packs/recreation/run.mjs walk-check
node scripts/isocity-packs/recreation/run.mjs catalogue
node scripts/isocity-packs/recreation/run.mjs scale
node scripts/isocity-packs/recreation/run.mjs street-scale
node scripts/isocity-packs/recreation/run.mjs transit-scale
node scripts/isocity-packs/recreation/run.mjs large-scale
node scripts/isocity-packs/recreation/run.mjs fleet
node scripts/isocity-packs/recreation/run.mjs large-sites
node scripts/isocity-packs/recreation/run.mjs yards
node scripts/isocity-packs/recreation/run.mjs regulation
node scripts/isocity-packs/recreation/run.mjs footprints
node scripts/isocity-packs/recreation/run.mjs visits
node scripts/isocity-packs/recreation/run.mjs paths
node scripts/isocity-packs/recreation/run.mjs audit
node scripts/isocity-packs/recreation/run.mjs render
node scripts/isocity-packs/recreation/run.mjs film
node_modules/.bin/tsc -p scripts/isocity-packs/recreation --pretty false
node_modules/.bin/eslint --no-cache src/components/game/roam/assetPacks/recreation scripts/isocity-packs/recreation
```

| 检查 | 本次结果 |
|---|---|
| scale | 447 条记录的近远景几何、选用关系与占地边界。218 个声明了入口的模型，两种镜像状态下共 5,232 条入口射线，门槛前后各 0.7 米无阻挡。另测 60 个停车位的轿车净空。 |
| street-scale | 实测静立成年市民身高、轿车与公交车长，输出含长椅、快递柜和候车亭的对照图。 |
| transit-scale | 6 款飞机、5 种客舱、4 类列车和 2 种船舶。3,399 个进离场采样和 26,944 个船体角点采样，验证四向靠泊、转向、交付与离港。 |
| large-scale | 204 项跑道、箱体、站场轨距、高架站台端部和校园跑道的网格或射线检查。另测 5 条游乐设备闭合路线，每条 2,000 段。 |
| fleet、large-sites、yards | 输出交通工具同尺度侧视与两张大型设施拼图。 |
| regulation | 12 款运动场地共 124 项网格检查，覆盖边线、篮圈、球网、球门、垒距、泳道和下层看台净空。 |
| footprints | 38 种扩地设施，152 次旋转、38 次蓝图复制、38 次分享编解码、114 次拆除、76 次边界裁切与保留。 |
| visits | 66 个目的地 × 4 个朝向 × 2 种镜像状态，共 528 条行程、63,360 个姿态采样、56 次乘客与设备对齐检查。另测双人秋千、暂停与倍速、天气与拆除中断、8 种上下公交组合、住户自动到访 12 款运动场地及摩天轮再返家，以及驾车或骑行停车、投篮、取车和返家。 |
| paths | 固定随机种子后，113,955 条向上射线检查 101 条路线上的身体中心与两侧的静态净空，未发现命中。未覆盖升降段、游泳、动态部件或所有并发路线。 |
| audit | 核对 scope.txt、建造目录、尺寸、图集、顶点、法线、索引、退化三角形、镜像、边界及实例复用。共 296 次烘焙、672 条门洞开闭射线、268 次四向摆放。 |
| render | 重建离线预览和 8 张拼图，检查 Chrome 的 390 × 844 和 1280 × 780 两种视口。 |
| film | 207 帧，864 × 486，15 帧每秒，H.264，无声。 |

按每款一份非镜像、关门的静态几何统计，近景合计 417,986 个三角面，远景 77,982 个，中位数分别为 4,154 和 844。近景面数最高的是现代足球场，近景 32,272 面，远景 3,630 面。不另计人物与动态实例。尚未在完整 Next.js 游戏页面或手机实机上测量全城帧率。
