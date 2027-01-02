# IsoCity 商业摊位与街道家具

本包在 [入口文件](../../../src/components/game/roam/assetPacks/streets/index.ts) 导出 `packId = 'streets'` 和只读 `designs`。按建造目录的 `decor_vendor` 与 `decor_street` 两个分区去重，共 66 款，包含餐饮 19 款、商亭与服务设施 22 款、街道家具 25 款。各款的图集行列、包围盒、三角面和门槛见 [覆盖对照表](coverage.md)。

主游戏的模型注册表已引用本组模型。本次将 20 款营业柜台接入居民、库存、跟随与人物绘制。未改动公共模型注册表、主渲染器、存档、依赖、配置或原图。计数采用对照表所列的精建标准。66 款均有专用构件和远近分支，直接复用整款、仅有基础体和缺项均为 0。车架、柜台、铸铁构件和切角商铺主体在组内共享。造型依据项目原图重新建模，没有用精灵图当立面，也没有导入第三方模型或字体。

## 主游戏里的居民与摊位

[查看一名居民购买拿铁的六个画面](../../../public/assets/isocity-packs/streets/residents.webp)。测试城用游戏的 CityLife 调度器从住宅派人。图中居民 1 先在队中等上一名顾客，付款后这笔订单计入库存流水，最后拿着拿铁离开。人物、动作、收据和摊体来自游戏代码，街景背景和布光单独搭建。画面由独立测试程序渲染，未截取正在运行的游戏窗口。

1. 在有居民的住宅附近铺设连续的人行道或允许行人通行的街道，把咖啡车或其它餐车紧挨道路摆放。保持完工、通电、有岗位并且未废弃、未起火。进入漫游，或在地图中放大到可见居民的级别。取消暂停，让住宅居民按城市作息出发。
2. 19 种餐饮和售票亭均提供上班及购物目的地。跟随顾客可见前面还有多少人、正在付款、已购商品与价格、缺货和返程。点击摊位查看库存面板。顾客没买到商品不会带货。普通商店及其他 46 款沿用原有行为。
3. [居民队列](../../../src/components/game/roam/assetPacks/streets/residents.ts) 附着于游戏行人。接单顺序按到摊时间排，只有队首的消费进度会推进。阻塞者离开或行程被取消时，后面的人自动补位。暂停冻结进度。换店、火灾、断电、拆除或停止营业会结束访问，已付款的收据保留。使用原来的购物、结账、补货和返程机制。
4. 出发调度会避开已有两名上班行人或六名顾客行人前往的同一柜台。这个判断不计仍在车内的旅客，也不改动建筑岗位统计。真实上班居民到岗后，第一位根据队首订单操作，第二位在旁协助。游戏继续按建筑营业状态判断能否结账，不强制已有可见的店员到岗，顾客先到时仍可成交。
5. [位置与轨迹](../../../src/components/game/roam/assetPacks/streets/motion.ts) 使用模型朝向和镜像，售票员从八角亭后门进入，热带小吃亭从后侧进入。柜台的真实开口、读卡器和折叠台与独立演示共用。取货时 [人物手势](../../../src/components/game/roam/assetPacks/streets/gestures.ts) 用已有的三维人物骨架和实例批次。售票亭出售纸票，未添加游乐设施检票机制。

## 独立手动经营演示

打开 [街角小摊](../../../public/assets/isocity-packs/streets/index.html) 即可观看自动营业。需要支持 WebGL 2 的浏览器，不用启动服务。也可以看 [手动萃取界面](../../../public/assets/isocity-packs/streets/operate.webp)、[16 秒咖啡车录像](../../../public/assets/isocity-packs/streets/coffee.mp4)、[动作分镜](../../../public/assets/isocity-packs/streets/market.webp)、[取餐近景](../../../public/assets/isocity-packs/streets/plates.webp) 和 [20 款营业场景](../../../public/assets/isocity-packs/streets/stalls.webp)。

1. 点「我来操作」，等顾客上前。点收款机旁的浮标或底部收款按钮。顾客感应付款后，从两个品项里选择订单上的商品。选错可重试。
2. 手动经营咖啡车时，选对品项后点机器上的「启动萃取」。单份目标 30 mL，双份 60 mL。可以暂停和继续出液，达到目标时自动停泵。默认街景会切到操作台，在萃取完成时切回。自行选择的机位会保留。
3. 其他摊位可切换到「操作台」看店员制作。商品备好后点「交给顾客」或「递票」，顾客拿走后计入本摊营业额。可拖动旋转、双指缩放。
4. 点「自动营业」可从当前步骤继续。切换摊位会重新开始排队，已完成订单的金额在本页面内分别保留。「重开」只清空当前摊位，刷新页面会清空全部演示记录。金额为模拟值。
5. 「平视」将相机放在约 1.65 米眼高。「取餐区」能近看餐托、纸杯和店员的手。按钮「开声音」启用通过 Web Audio 在本机合成的街道底噪、脚步、刷卡提示音、设备工作声和放杯碰触声。默认静音，暂停或切到其他标签页时停声。录像为无声版。
6. 「模型图鉴」返回原来的 66 款模型检查器。用 `?stall=kiosk_ticket` 可直达售票亭，用 `?view=models` 或 `#bench_park` 可直达图鉴。

营业场景涵盖全部 19 款餐饮和售票亭，共 20 个摊位。咖啡车的操作面朝店员，演示中有萃取液流、杯内液位、蒸汽、出杯和接杯动作。其他摊位按品类使用不同操作点和交付物，制作过程为简化动作。座椅上的休息者及路过的行人属于场景演示。模型图鉴中的其余 46 款没有单独的经营流程。

小广场用了独立的 [街景](square.ts)、[光照层](lighting.ts)、[菜单牌和读卡器](board.ts) 及 [环境音效](foley.ts)。街坊立面、露天桌椅、带灯彩旗、路沿和小巴仅在营业演示里使用。灯晕和接触阴影用实例化面片合批，主要人物和配件共用两组实例缓冲。菜单价格与收款金额从同一份品项定价读取。每张菜单图在换摊时绘制一次，读卡器只在订单或收款状态改变时重绘。

顾客按前后顺序错时上前，会在队中看手机、向店员点单、付款。上一位顾客离开后继续沿步道走，买咖啡的人会举杯。顾客、路人、小巴按预设轨迹循环，车辆无交通灯或自主避让算法。制作节奏经过加速，商品从备好的一份开始演示装盘和递交。动作、价格及人数仅用于展示，不用于推算真实商铺的周转率。

演示经营状态机在 [service.ts](../../../src/components/game/roam/assetPacks/streets/service.ts)，交付和排队坐标在 [action.ts](action.ts)，人物姿态在 [people.ts](people.ts)。经营逻辑和演示人群仅在独立页面运行，不接管主游戏居民或财政，不会写入游戏存档。

## 查看

- [离线交互预览](../../../public/assets/isocity-packs/streets/index.html) 可用支持 WebGL 2 的浏览器直接打开。下拉框或方向键切换，拖动旋转，滚轮或双指缩放，右键平移。「视高」将眼高放在模型地面上方 0.082 格。支持背面、夜间、远近、镜像和门状态。固定开口和无门物件不会因门状态改变。可以在文件地址后添加 `#food_coffee` 等类型名定位。
- [餐饮总览](../../../public/assets/isocity-packs/streets/food.webp)、[商亭总览](../../../public/assets/isocity-packs/streets/shops.webp)、[街道家具总览](../../../public/assets/isocity-packs/streets/furniture.webp) 均按各自模型大小自动取景。
- [步行视角与夜景](../../../public/assets/isocity-packs/streets/views.webp)、[背面、镜像和远景](../../../public/assets/isocity-packs/streets/detail.webp) 用于查看近处构造。近距离镜头会裁切高处。
- [同尺度昼夜街景](../../../public/assets/isocity-packs/streets/street.webp) 使用等比例模型，缩短了各地块中心间距以便同屏观察。铺装和补光点光源只用于这个布景。模型本身使用共享材质中的 `lit` 表面，不会逐盏创建实时光源。

## 接入

1. 在上层根据建筑实际类型查表，保留原有的施工、废弃、风格和可见性判断。默认风格下 `selectSpriteSource` 应返回 `variantType === 'extra'`、`extraSheetId === 'decor-' + design.atlas.sheet` 以及相同的零基行列。本包 id 采用 `streets:<type>`。
2. 每格 20 个模型单位，`bake` 已换算到格。所有条目均占一格，原点在地块中心，地面为 0，+Y 向上，+Z 面向顾客。实例绕 Y 轴旋转，`yaw = π/2` 时朝 +X。额外图集默认保持原向。确实需要翻转的场景传 `mirrored: true`，让烘焙器处理绕序，勿再用负缩放。字牌在绘制时补偿镜像。
3. 每个 `id / lod / mirrored / open` 组合缓存一份几何。可直接使用下方的独立接口。公共 `createAssetLibrary` 的 `Design` 另要求集合、室内类型和必填门槛，合并时需做类型适配。验证脚本只在实例复用测试里为无门物件补空值，不能将该空值用作行人目标。批量时预估最大容量，给几何绑定每实例一个 `electric` 浮点值，统一更新昼夜 uniform。每个 LOD 共用一个材质，销毁时释放实例、几何和材质。
4. 16 项提供了 `portal`。十款切角店、公共厕所、医护服务亭和拍照亭支持开关。公共厕所两扇门联动，门槛指向本地坐标左门。石拱、街机厅、VR 馆保留固定开口。门槛的 `u/v/width/height/lift` 均以格计，先按镜像取反 u，再用实例的 Y 旋转与平移变换，y 取地面加 lift。不要把柜台、露天货架或街道家具设成室内入口。内部展示构件不是导航网格，进入行为和碰撞仍须由上层协调。

```ts
import { designs } from '@/components/game/roam/assetPacks/streets';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';

const byType = new Map(designs.map(d => [d.type, d]));
const night = { value: 0 };
const materials = [createRealisticMaterial(night), createRealisticMaterial(night, true)];
const item = byType.get('food_coffee')!;
const geometry = bake(item.draw, { lod: 'near', mirrored: false, open: false });
// geometry 与 materials[0] 可直接交给 THREE.Mesh。
```

## 验证与复现

在项目根目录执行以下命令。脚本使用已有依赖和独立临时浏览器目录，不开端口，也不写入 .next。

```sh
node scripts/isocity-packs/streets/check.mjs
node_modules/.bin/eslint src/components/game/roam/assetPacks/streets scripts/isocity-packs/streets
node scripts/isocity-packs/streets/preview.mjs
node scripts/isocity-packs/streets/preview.mjs food shops furniture views detail street market plates stalls
node scripts/isocity-packs/streets/test-ui.mjs
node scripts/isocity-packs/streets/record.mjs
node scripts/isocity-packs/streets/regression.mjs
node scripts/isocity-packs/streets/regression.mjs test-inventory test-pedestrians test-curb-parking test-city-life test-city-life-interiors test-follow test-follow-actors test-follow-camera test-follow-vehicle test-follow-indoor
node scripts/isocity-packs/streets/residents.mjs
```

第一条运行目录对照、几何与实例测试、局部 TypeScript 检查，并生成覆盖表。第三条只生成一个内嵌 Three.js 和本包代码的 HTML。第四条还会在本机 Chrome 中逐张导出图像。第五、六条分别测试窄屏交互和通过本机 FFmpeg 导出无声营业录像。末尾三条分别运行居民专项测试、已有回归和居民分镜渲染。可用环境变量 `CHROME` 指向 Chromium 或 Chrome Headless Shell 的可执行文件。

- [居民专项测试](test-residents.ts) 核对 20 款摊位的工位和购物目的地，四朝向和镜像位置、近远景显示、队首购买最后一件、缺货、暂停、营业中断、取消排队、步行回家、骑行取车和摊位点选。另用 [测试城](resident-town.ts) 运行实际调度器，验证同一行程从住宅出发、收据和返家。
- 独立营业测试对 20 个点位各执行两笔手动订单，覆盖暂停、误选、重复操作、拿取、离开、记账和自动营业的时间步长一致性。咖啡车另测单份与双份的出液量、中途停泵、继续萃取及自动接管。
- 每个摊位另采样 1,100 次，检查队列相邻中心距离、取货后离开人行道边缘的距离和手臂接近完全伸展时的目标点。当前样本中排队中心最近约 0.95 米，估算的最大伸手距离约 0.67 米。这些是固定路线和姿态的抽查，不代表任意动作的全身碰撞检测。
- 检查 528 个组合的有限属性、索引、非退化三角形、落地和四向占地。另以 0.013 模型单位为容差检查分片包围盒的支撑连接，作为发现悬空件的辅助检查。该方法不能证明任意两个曲面都没有交叠。
- 对 16 处门槛做 1,728 次射线检查，并核对四向实例矩阵、镜像门槛、供电标记、缓存和两个 LOD 材质的复用。
- 每款在默认关门状态下，近景平均 2,110 个三角形，最高 5,104 个，远景平均 444 个，最高 1,108 个。各取一份非镜像近景和远景，共 13,223,708 字节索引和顶点属性。该值不含实例矩阵、驱动和 JS 对象开销。
- 以上为游戏逻辑回归、独立渲染和几何测试。未运行共享工程的 Next.js 构建，也没有对真实手机进行游戏帧率测试。
