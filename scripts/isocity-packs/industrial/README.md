# IsoCity 工业、农业与水电设施

[离线交互预览](../../../public/assets/isocity-packs/industrial/index.html) · [逐项覆盖表](COVERAGE.md) · [测量数据](../../../public/assets/isocity-packs/industrial/metrics.json) · [模型入口](../../../src/components/game/roam/assetPacks/industrial/index.ts)

主游戏已通过 modelRegistry 使用本组模型。建筑入口、玩家步行、市民通勤和配送车辆已接入现有系统。本次未修改游戏存档、依赖、公共注册表或原图。离线预览使用项目 Three.js、原有的 bake 和 createRealisticMaterial。HTML 内嵌一次渲染代码、许可证和压缩的原图缩略图，直接在支持 WebGL 2 的浏览器中打开，无需启动 Next.js。

## 查看人车进出

- **独立预览**　选择「仓库」「农机库」或「锯齿顶厂房」，点击「作业演示」。可拖动进度、暂停、切换工人视角、夜间和镜像。[六帧演示](../../../public/assets/isocity-packs/industrial/activity.webp)采用单地块短循环，复用主游戏的人物、车辆、门和进出轨迹。该演示没有城市路网，也不读取存档。
- **主游戏**　在同一条双向路的不同位置建成仓库和锯齿顶厂房，保证主门正对道路。游戏时间早上 5 点至晚上 7 点前，在有可用往返路线及空闲装卸位时自动派车。进入三维漫游可跟随车辆，或沿标线步行进厂。住宅和有岗位的运营建筑接通人行路线后，居民可以从家出发、进厂上班再回家。[主游戏渲染抽查](../../../public/assets/isocity-packs/industrial/live.webp)使用临时小地图，直接调用游戏的城市、室内和人车渲染层，在指定阶段截图。
- **范围**　52 个主类型中，32 个有步行入口。仓库、货运仓库、物流中心和农机库可发车返仓，另有 14 个能接车装卸的主类型。其余 14 个入口只供步行。20 个主类型没有登记室内入口。实际外观由图集选格决定，例如部分小工厂会显示露天农地。逐项能力和室内通道深度见 [COVERAGE.md](COVERAGE.md)。
- **限制**　玩家在门前与室内划定的通道步行。货车和拖拉机由模拟调度，未增加玩家驾驶或载人功能。图集里的静态车辆、牲畜及生产设备不会自动变为可操控实体。装卸采用实时车辆和货箱动作，经济库存仍由原有系统记账。拉近镜头可以看到卷帘、工位和尾板动作。

## 范围和来源

| 范围 | 主类型 | 额外图集条目 |
|---|---:|---:|
| 工业与仓储 | 16 | 大工厂 dense 行 4 的 3 个外观，小工厂 farm 行 0、1、5 的 15 个外观 |
| 农业与牧场 | 26 | 0 |
| 水电、回收与物流 | 10 | 水塔等级 2 至 5 的 4 个外观 |
| 合计 | 52 | 22 |

52 个去重主类型均有独立精建模型。额外条目中 7 个精建、12 个复用、3 个基础。主类型和额外条目均无缺项。精建表示按每款用途和图集外形搭建主体、局部结构及近远景。基础为小工厂抽取的拖拉机、收割机和翻斗车，车辆及作业地面做了简化。复用对应 10 个同格农田和畜舍、钢制水塔、农机库，表内列出具体来源。农用水塔和农机棚沿用本组相近模型，不能完全还原原图锈色或农具摆设。公共库的 power_plant 不在此组内。

审查了 sprites_red_water_new、water1、farm、shops、services-2 和 dense 六张 WebP 图集。对照表采用实际 selectSpriteSource 返回的行列，normal 取主表顺序，extra 由地标定义定位。水塔一级取 services-2 行 0 列 0。services-2 最后一行的三张建筑与菜单用途存在差异，重型工厂保留折角厂房，工地保留砖墙和未完工围场，机库使用拱顶和宽门来表达功能。核电站遵循原图的蓝色穹顶和架空连廊。主类型默认映射原版 sprites4，其他主题、在建状态和废弃状态交给原有逻辑。

## 接入

- 从本组 index.ts 导入 `packId`、`designs`、`variants`、`matchIndustrial`、`asLibraryDesign`。designs 包含 52 个唯一类型，variants 包含 22 个位置与等级变体。原图选择前不要用类型覆盖位置变体。向 matchIndustrial 传入实际原版 selectSpriteSource 的结果，保留其行列，模型选定后再做镜像和旋转。
- 每格 20 建模单位，原点位于地块中心，+Z 朝街，Y 向上。bake 已换算到格。各模型的 size 等于模拟占地的宽和深。镜像由 bake 翻转顶点和绕序，场地只传正尺度的 yaw 和地块中心。直接调用 bake 时，可用 `{lod:'near',open:true,mirrored:false}`。far 不画大部分扶梯、法兰、货架和细叶。
- asLibraryDesign 只为现有库提供类型适配。复用条目通过 reuseOf 指向相同的模型 ID。先按适配后的 ID、LOD、门态及镜像分组，合并同组摆放点，然后每次更新只调用一次 batch.place。重复调用 place 会替换该组的点位。分区或场景销毁时调用 library.dispose。
- 32 个主类型、含变体共 36 项提供实际可开合的主门洞。portal 为格单位，门槛高度为 0.011 格。用原条目的 portal 判断是否开放入口。适配器对于无门洞的设施填入零尺寸以满足公共库类型，这些坐标不可用作出生点。只登记一个主入口，其余附房和副门保持关闭。
- access.ts 依照图集选择入口，bay.ts 提供净深、步行带、工作台和门体。entrances.ts 把局部门槛变换到对应的朝向和镜像。walkSurface.ts 约束玩家移动。近景直接使用中空建筑，不对工业模型重复切割房间。interiors.ts 对同一扇门取工人、玩家与货车所需开度的最大值。
- freight.ts 校验门前车道、装卸位和往返路径。vehicleSystems.ts 在原有 Car 上保存配送阶段，沿用游戏时钟、信号灯及交通推进。motion.ts 共用门态和倒车曲线，fleet.ts 以实例零件绘制箱车、活动尾板和农机。无合适车门的商铺可以路边卸货。无返程道路、同格道路或车位已被占用时不生成该趟任务。途中拆除建筑或道路可取消任务。
- 以下函数演示一组已经按同一几何原型、门态、镜像和 LOD 归并的摆放点。容量在首次申请时确定，后续使用同一上限。night 是共享昼夜 uniform，powered 随每个实例写入。

```ts
import { asLibraryDesign, matchIndustrial } from '@/components/game/roam/assetPacks/industrial';
import { createAssetLibrary, portalPosition } from '@/components/game/roam/realisticAssets';
import type { Placement, DetailOptions } from '@/components/game/roam/realisticAssets';

const night = { value: 0 };
const library = createAssetLibrary(night);

function placeGroup(
  building: Parameters<typeof matchIndustrial>[0],
  sprite: Parameters<typeof matchIndustrial>[1],
  sites: readonly Placement[],
  options: DetailOptions,
  capacity: number,
) {
  const item = matchIndustrial(building, sprite);
  if (!item) return;
  const model = asLibraryDesign(item);
  const batch = library.batch(model, options, capacity);
  const mesh = batch.place(sites);
  const thresholds = item.portal
    ? sites.map(site => portalPosition(model, site, options.mirrored))
    : [];
  return { mesh, thresholds };
}
```

## 验证与成本

| 项目 | 实测结果 |
|---|---|
| 几何及来源 | 74 个图集命中、62 个不同原型。近远景、门态、镜像共 592 组 |
| 入口 | 每组 4 个朝向，每个朝向 9 × 5 个采样点，36 项共 51,840 条开闭射线。另以 696 条射线检查人车通道净深 |
| 步行和通勤 | 36 项 × 4 朝向 × 2 镜像，共 288 组门口进出、工位、门框与后墙限制。市民调度验证住宅至锯齿厂的通勤往返 |
| 车辆 | 真实车辆更新回调验证仓库至锯齿厂、货运仓库至化工厂、农机库至饲料加工站、物流中心至维修厂、仓库至商铺五条往返路线。检查同车身份、停车让行、单行道返程、占用互斥、暂停和拆除 |
| 52 款主模型 | 每款取两种门态中较大值。近景 1,548 至 13,816 个三角形，平均约 5,213 个。远景 204 至 2,692 个，平均约 687 个 |
| 62 个原型 | 每原型保留一份几何时，顶点与索引数组按较大门态合计约 25.84 MiB 近景或 3.23 MiB 远景。未计渲染器、实例、镜像缓存、人车和室内零件或显存开销 |
| 批绘 | 共享库每种原型每组一个 InstancedMesh，实测 4 个摆放点、四向变换、实例通电状态和 12 项复用缓存 |
| 预览 | 隔离 Chrome 软件 WebGL 渲染八张建筑抽查图、单地块作业图和游戏场景图。390 × 844 视口检查图集、切换、复位、暂停、拖动进度、工人视角和布局 |

建议仅对可见地块按需建立批次，远处使用 far，批量出现的田地优先保留远景。上述数据是几何测量与功能验证，尚未实测游戏内帧率或手机真机负载。风车、水轮、机械臂和牲畜为静态几何。玻璃沿用项目的不透明反射着色，温室通过通风开口展示苗床。

[工业](../../../public/assets/isocity-packs/industrial/industry.webp) · [农业](../../../public/assets/isocity-packs/industrial/farm.webp) · [水电](../../../public/assets/isocity-packs/industrial/water.webp) · [变体](../../../public/assets/isocity-packs/industrial/variants.webp) · [街面](../../../public/assets/isocity-packs/industrial/street.webp) · [背面镜像](../../../public/assets/isocity-packs/industrial/reverse.webp) · [夜间](../../../public/assets/isocity-packs/industrial/night.webp) · [远景](../../../public/assets/isocity-packs/industrial/far.webp)

在仓库根目录执行以下命令。完整重建使用临时 Chrome 配置和本地文件，不启动服务器，不占用 .next。可用 CHROME 环境变量指定 Chromium 可执行文件。

```sh
node scripts/isocity-packs/industrial/build.mjs --audit
node scripts/isocity-packs/industrial/build.mjs
node scripts/isocity-packs/industrial/check.mjs --regression
node scripts/isocity-packs/industrial/contact.mjs
node scripts/isocity-packs/industrial/contact.mjs --live
node scripts/isocity-packs/industrial/smoke.mjs
node_modules/.bin/tsc -p scripts/isocity-packs/industrial
node_modules/.bin/eslint scripts/isocity-packs/industrial src/components/game/roam/assetPacks/industrial
```

