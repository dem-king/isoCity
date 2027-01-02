# IsoCity · Skyline

[离线交互图鉴](../../../../../../public/assets/isocity-packs/skyline/index.html)　
[逐款对照表](../../../../../../public/assets/isocity-packs/skyline/coverage.md)　
[图集、门槛和几何开销 JSON](../../../../../../public/assets/isocity-packs/skyline/coverage.json)

这是可独立烘焙的建筑外壳包。交付时未改公共注册表、主渲染器、室内系统、原图或存档。交互图鉴内置原图缩略图、Three.js、OrbitControls、项目材质和模型代码，可在启用 WebGL 2 的浏览器直接打开。地址末尾加 `#grand_theater` 等类型名可定位模型。没有持续的动画循环。

## 覆盖

按建造目录的类型去重，共 37 个。31 个精建款均有按图集制作的主体、围护结构、入口和近景构件。5 个基础款已有双档三维外壳和入口，简化部分如下。

| 类型 | 基础款保留与简化内容 |
| --- | --- |
| city_zoo | 兽舍、围场、拱门与静态动物。动物使用简化体块 |
| future_city | 环形科技广场和反应装置。未制作漂浮投影与活动机械 |
| high_tech_complex | 圆柱反应塔、玻璃围栏和接收器。未制作小型飞行器 |
| bubble_cafe | 四瓣彩色玻璃穹顶和屋顶甜筒。使用不透明反射材质，未制作透视柜台 |
| neon_arcade | 两侧街机、中央入口、灯箱和座椅。中央机位留作通道，屏幕为静态装饰 |

1 个复用款为 `vertical_forest_tower`。原图与 `realisticAssets/residences.ts` 的 `residences['dense:0:1']` 对应同一张 WebP、同一格和同样的 2×2 占地，直接引用该 Builder。未新增通用高层住宅、金融塔或街角餐厅。无缺失类型。

每个类型对应一款。原版 `office_low`、`office_high` 和 `mall` 的普通图共用 commercial 单元格。分别选用 dense (3,3)、normal (0,1)、dense (3,1) 作为本组代表款。未逐一制作这三种类型的随机衍生外观。图集信息来自 `selectSpriteSource` 和 `calculateSpriteCoords`，行列从 0 开始。独立图鉴中的参考图仅供比对，模型几何和材质不依赖缩略图。

## 接入

入口 [index.ts](./index.ts) 导出 `packId`、只读 `designs` 和类型 `SkylineDesign`。条目直接符合当前公共库的 `Design`，无模块加载时注册行为。下例演示复用公共实例库。

```ts
import { designs } from '@/components/game/roam/assetPacks/skyline';
import { createAssetLibrary, portalPosition } from '@/components/game/roam/realisticAssets';

const dusk = { value: 0 };
const library = createAssetLibrary(dusk);
const byType = new Map(designs.map(d => [d.type, d]));
const design = byType.get('office_high')!;
const site = { x: 10.5, z: 8.5, base: 0, yaw: Math.PI / 2, powered: true };
const options = { lod: 'near', mirrored: false, open: false } as const;
const batch = library.batch(design, options, 32);
const mesh = batch.place([site]);
const threshold = portalPosition(design, site, options.mirrored);
// 将 mesh 加入场景，按昼夜变化更新 dusk.value，场景卸载时调用 library.dispose()。
```

- 以 `skyline:<type>` 做批次键，按 `type` 选代表款。需要严格匹配精灵时，同时对照 `atlas.sheet`、`row`、`col`。优先使用原版已完工、未废弃、未切换主题的建筑。未命中时保留原渲染路径。公共库原有 `matchSprite` 不会自动识别本包。
- 建模单位每格 20，`bake` 已换算到格。取 `buildingEntrance` 的 `cx, cz, base, yaw` 或相同约定的地块中心。未指定入口时局部 +Z 临街。用 `mirrored: e.mirror === -1`，镜像由烘焙器处理，实例保持正行列式。
- `portal` 的 `u, v, lift, width, height` 都以格计。宽高为门洞尺寸。标准办公旋转门为 0.18 × 0.16，其他门为 0.125 × 0.145。门槛抬高 0.014。开门时外壳让出门扇和通道。
- `interior='standard'` 的 8 款可对接当前游戏的标准房间，分别为三款写字楼、两款商场、冲浪用品店、泡泡咖啡馆和复古快餐厅。`outdoor` 为动物园和航天展馆。其余 `custom` 表示需要按场馆另行接室内，现有成品为外壳和门洞。没有新增人物、车辆、导航或室内行为。
- 每个设计按远近、镜像和门状态按需缓存。首次申请设置批次容量，后续 `place` 传入该批次全部可见实例。材质全库共用近远两份，供电由实例属性控制。手机可优先用远景，仅对邻近建筑切近景。几何统计未包含实例矩阵、材质和驱动开销，未测实机帧率。

## 复验

在仓库根执行，使用已安装的 esbuild、sharp、three 与本机 Chrome。可用 `CHROME` 环境变量指定 Chromium 可执行文件。构建脚本创建独立临时配置，直接打开本地文件，不启动服务器。

```sh
node scripts/isocity-packs/skyline/build.mjs
node scripts/isocity-packs/skyline/build.mjs --audit
node_modules/.bin/eslint src/components/game/roam/assetPacks/skyline scripts/isocity-packs/skyline --no-cache
```

完整构建含审计、参考图、预览与四张抽查图。单独 `--audit` 不启动 Chrome。已有参考图时可用 `--preview` 重制预览。验证脚本核对 37 个清单项、296 个几何组合、3,552 条门洞射线、64 次真实入口坐标、标准房间内部净空、批次复用、供电状态和双材质。标牌字形反向补偿镜像，以保持文字可读。检查涵盖投影和入口的几何条件，未在共享游戏内进行人车联调。

[日景全览](../../../../../../public/assets/isocity-packs/skyline/day.webp)　
[夜景](../../../../../../public/assets/isocity-packs/skyline/night.webp)　
[街景](../../../../../../public/assets/isocity-packs/skyline/street.webp)　
[镜像远景](../../../../../../public/assets/isocity-packs/skyline/far.webp)　
[原图参考](../../../../../../public/assets/isocity-packs/skyline/originals.webp)
