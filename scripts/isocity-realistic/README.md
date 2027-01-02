# IsoCity 独立建筑资产

用支持 WebGL 2 的浏览器直接打开 `public/assets/isocity-realistic/index.html`。保留同目录的 viewer.js 和 references.js。预览可按图格检索、切换近远景、镜像、供电、昼夜和留门状态，并导出当前单体 GLB。点击等距复位，右键平移，方向键切换。预览地台和车道仅供定位，GLB 使用通用 PBR 替代实时着色器，可在 Three.js 里读回自定义 _SURFACE 属性。原图裁自工作区 WebP，预览单独去红底、去边缘残片，模型没有使用原图贴片。

## 范围

默认 sprites4 已竣工、未废弃。coverage.json 记录实际选图结果、零基行列、示例格坐标与等级，按建筑类型和图格组合计数，含交通、景观、装饰。354 个类型、26 张图集、502 条映射。current 是原运行时的 detailKind，proxy 表示仅检测到基础几何，proxyParts 为独立地块测试时的实例数，不是面数。已有 villa、shop、tower、bistro、cottage 共 5 种精模对应 6 条，均未替换。本包 95 种对应 96 条，低密和高密公寓的主表图格相同，复用同一模型。余下 400 条尚无本包专模，含办公、商场、工农业、交通及装饰等。主题包和施工、废弃状态交回原渲染链。

| 类别 | 新增款式 | 选图范围 |
|---|---:|---|
| 庄园 | 30 | 主表和 29 个替代图格，原有 r0c1 留给 villa |
| 商铺 | 21 | 主表两款及 19 个替代图格，原有 r0c1 留给书店 |
| 住宅 | 12 | 高密住宅全部 6 款、红砖公寓、彩色街坊、光伏小宅、青瓦木屋、露台别墅、双层花园宅 |
| 公共 | 32 | services 六行各五级，另有市政厅和博物馆 |

comparison.jpg 是八例四视图。villas.jpg、shops.jpg、homes.jpg、civic.jpg 覆盖全部款式，图下两个数字依次为近远模三角形数。

## 可选接入

入口为 `@/components/game/roam/realisticAssets`。以下片段在分区重建时收集实例，在初始化时创建一次库。用原始格坐标选图，先保留原 detailKind 分支，未命中则沿用原路径。命中时仅替换外壳，保留挡土墙和车道，避免叠加原简模。

```ts
import { createAssetLibrary, matchSprite } from '@/components/game/roam/realisticAssets';
import { selectSpriteSource } from '@/components/game/buildingSprite';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';

const assets = createAssetLibrary({ value: 0 });
const design = matchSprite(b, selectSpriteSource(b.type, b, gx, gz, getDefaultBuildingStylePack()));
if (design && entrance) {
  const batch = assets.batch(design, {
    lod: 'near', mirrored: entrance.mirror === -1, open: false,
  }, 14);
  const mesh = batch.place([{ x: entrance.cx, z: entrance.cz, base: entrance.base,
    yaw: entrance.yaw, powered: !!b.powered }]);
  parent.add(mesh);
}
```

- 实际批量接入应将同款、同 LOD、同镜像和门状态的可见实例合并后一次传给 place。该调用替换整批，空数组隐藏整批。首次申请设置最大容量。同一库每个组合只有一个批次，跨区可统一收集。用 assets.night.value 设 0–1 夜色，卸载时调用 assets.dispose()。也可单独调用 createRealisticGeometry 和 createRealisticMaterial。
- 模型单位为格，中心原点，Y 向上，+Z 临街。先沿本地 X 镜像再绕 Y 旋转，勿再施加负缩放。豪宅及露台别墅在 +Z 留出 0.25 格车位，部分泳池与花园相应平移。公共建筑当前没有 buildingEntrance，接入者可传入地块中心、地基、临街 yaw，按 portalPosition 取世界门槛。
- open 预留门口或移除首层核心，不含动态门、家具或人物。interior 为 standard 时可对接游戏门厅尺寸，须协调原有室内自带的招篷、车库和玻璃，避免重复。custom 表示公共建筑或特殊展厅需专门室内，outdoor 为露天滑板场。未在游戏内联调。
- costs.json 记录每款闭门原型的三角形、顶点及索引缓冲区合计字节和高度。近景中位 8,177 三角，远景 948。batches.json 来自独立 WebGL 渲染器，四款各测试 1、5、14 个近模和 64 个远模，单一组合一次主通道绘制，每个实例 68 字节。阴影、其他材质及场景另计。建议按视锥与距离惰性创建，手机优先沿用 5 个近模的上限，远处大面积城区保留原简模。未测真机帧率。

## 复验

项目根目录执行 `node scripts/isocity-realistic/build.mjs`。只用项目已有依赖，独立临时目录打包，校验 95 款 × 8 种组合、9,120 条射线、镜像朝向、供电及映射后重新生成预览。可选 `node scripts/isocity-realistic/render.mjs` 需外部已有的 playwright-core 和 Chromium，支持 NODE_PATH 和 CHROME，直接访问 file URL。该脚本回读 3 个 GLB、验证控件、批次及全部等距图，生成对照图。无需启动 Next 或更改存档。
