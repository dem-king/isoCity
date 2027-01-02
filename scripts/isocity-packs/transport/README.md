# IsoCity 交通枢纽、停车与滨水设施

[直接打开离线模型室](../../../public/assets/isocity-packs/transport/index.html) · [逐款对照表](COVERAGE.md) · [模型入口](../../../src/components/game/roam/assetPacks/transport/index.ts) · [几何报告](../../../public/assets/isocity-packs/transport/audit.json)

已制作 38 个建造类型，其中 36 个地面类型、2 个高架层工具。35 个精建、3 个基础。已通过游戏的模型注册、三维角色渲染、步行和城市生活调度器接入。所有新增状态都保存在运行时，不变更存档。所有模型为本包新建，复用项目的几何基础件、烘焙器和材质。参考图只在模型室中显示。

## 进入新空间

[查看八张步行镜头截图](../../../public/assets/isocity-packs/transport/rooms.webp)。在 3D 视图中用选择工具选中已完工的建筑，切换到步行后向前走。也可以从街道走到门前。屏幕提示出现后按 **E** 或点击按钮。进入后可用 WASD、鼠标或触屏摇杆与拖动环视。再按 **E** 或点返回按钮回到原入口，Esc 返回建造视角。

| 建筑 | 入口 | 进入后 |
| --- | --- | --- |
| 地下停车广场 | 两条长椅之间的电梯门 | 沿侧边斑马线到车位后方。四个车位由游戏停车需求调度，车道、坡道与车位禁止步行穿越。 |
| 地铁站 | 绿灯栏杆内的下行梯底 | 走下楼梯，穿过闸机到站台黄线前。接通有道路的两站和地下线路后，能看到列车进站、开关门和实际乘客上下车。玩家步行止于站台。 |
| 机场 | 穿过航站楼正门，到值机柜台前 | 可沿过道到前后舱门旁看窗外。没有离港航班时先参观地面客舱。人口达到 2,000 且模拟运行时，按游戏班次等候本机场下一架离港飞机。航班结束或离开模拟时自动返回。 |
| 灯塔 | 走进塔底的爬梯区 | 绕透镜走完整圈，俯瞰城市和水面。访客也会上塔观景并返回。 |

四处入口均采用交互切换。地下空间单独渲染，不需切开地形。电梯与爬梯没有逐级动画，机场没有可行走的登机廊桥。飞机共用一套四座并排的示意客舱，跟随所登航班的位置、方向与俯仰，窗外显示当前城市。机场接收已到柜台且没有返程预约的单程旅客，每班最多转移 18 人。退出客舱只切回步行视角，航班仍继续。普通街景跟随镜头保持原有地面追踪方式。

## 在游戏里看人车进出

[六个实景抽样画面](../../../public/assets/isocity-packs/transport/scenes.webp) 使用游戏的角色、船只与建筑实例绘制代码，采用独立测试地块和指定的行程进度。离线模型室用于查看静态模型和门洞。实际行程在 IsoCity 的游戏时钟上运行。

- 公交总站临机动车道路，沿通路布置至少两个站牌。公交发车、回库与线路候客使用独立计时。满库时回程车辆在入口等候。
- 铁路、高铁和地铁需连通两个有接驳道路的站。行人先走到站台，候车计时独立于此前的步行。车辆停站时间足够且有余位，才移交乘客及其行程编号。漫游步行可穿过普通站门、航站楼、总站大厅和灯塔入口。近景和中景中的四处公共门洞常开。
- 公共车位按停车需求派车和释放，由实际车辆运行时和停放实例交接。自驾市民继续使用路缘停车与取车机制。停车楼右、左、右三段坡道依次到达屋顶。塔库车辆进入机房后隐藏。地下停车广场的四个车位位于 B1。
- 集装箱港与装卸码头通过同一货运调度派车。港口临机动车道路，需有往返均可达的送货目的地。货车用中央装卸车道，步行留在两侧。
- 游艇码头和丁字栈桥的陆侧需有接驳步道或道路。水侧须至少有两格连续直航水面。访客抵达后，可由一艘可用的游船靠泊接客，随实际船体往返，回到原栈桥后再安排返程。每个码头一次一艘载客船，载客行程中不重复派人。其他停泊的展示船保持静态。

## 查看与复查

用支持 WebGL 2 和 DecompressionStream 的现代浏览器打开单文件 `index.html`。离线文件包含压缩后的预览程序、Three.js 许可证和图集缩略图。下拉菜单选款，拖动旋转，滚轮或双指缩放，按 Shift 拖动平移。开门只在四款有真实门洞的设施上启用。高架站可切换跨路版。末尾添加 `#lighthouse` 等类型名可定位模型。

- [白天、开门](../../../public/assets/isocity-packs/transport/day.webp) 与 [背面夜间、镜像关门](../../../public/assets/isocity-packs/transport/night.webp)
- [交通低视角](../../../public/assets/isocity-packs/transport/detail.webp) 与 [滨水多视角](../../../public/assets/isocity-packs/transport/shore.webp)
- [远景简化](../../../public/assets/isocity-packs/transport/far.webp)

在仓库根执行下列命令。仅使用项目已有依赖和独立临时目录。脚本不启动服务，也不写入 Next.js 构建目录。

```sh
node scripts/isocity-packs/transport/build.mjs --audit
node scripts/isocity-packs/transport/build.mjs
node scripts/isocity-packs/transport/build.mjs --render
node_modules/.bin/eslint src/components/game/roam/assetPacks/transport scripts/isocity-packs/transport --no-cache
```

第一条只校验及生成 JSON，第二条另生成自包含 HTML，第三条还用本机 Chromium 顺序执行七组截图任务和离线交互测试。单独刷新四处空间的游戏画面可加 `--render --rooms`。可用环境变量 `CHROME_BIN` 指定浏览器可执行文件。模型脚本有变更时，请同时更新对照表的面数。

## 接入代码

[模型注册](../../../src/components/game/roam/modelRegistry.ts) 读取本包导出的 designs 数组。每条含 id、type、size、label、draw，可选 portal、atlas。高架站使用单独的 deckModel 分支。坐标及道路朝向见 [space.ts](../../../src/components/game/roam/assetPacks/transport/space.ts) 和 [frontage.ts](../../../src/games/isocity/transit/frontage.ts)。

- [行走碰撞](../../../src/components/game/roam/assetPacks/transport/walking.ts)、[市民场内路线](../../../src/components/game/roam/assetPacks/transport/passengers.ts)、[城市生活](../../../src/components/game/cityLife/engine.ts)
- [公交和停车路线](../../../src/components/game/roam/assetPacks/transport/driving.ts)、[港区装卸位](../../../src/components/game/roam/assetPacks/transport/quay.ts)、[船客同步](../../../src/components/game/roam/assetPacks/transport/cruise.ts)
- [室内模型](../../../src/components/game/roam/assetPacks/transport/rooms.ts)、[入口与碰撞](../../../src/components/game/roam/assetPacks/transport/destinations.ts)、[室内渲染](../../../src/components/game/roam/assetPacks/transport/roomScene.ts)、[地铁乘客](../../../src/components/game/roam/assetPacks/transport/transfers.ts)、[航班登机](../../../src/components/game/roam/assetPacks/transport/access.ts)
- [室内进出测试](indoors.ts)、[游戏镜头截图脚本](roomViews.ts)
- [路线回归](mobility.ts)、[实景截图](scenes.ts)、[静态模型检查](audit.ts)

下面是跨路站体单独烘焙的最小示例。

```ts
import * as THREE from 'three';
import { designs, stationType, stationYaw, spanningStations } from '@/components/game/roam/assetPacks/transport';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';

const byType = new Map(designs.map(d => [d.type, d]));
const night = { value: 0 };
const materials = { near: createRealisticMaterial(night), far: createRealisticMaterial(night, true) };

// 示意一个跨道路高铁站批次。矩阵坐标按格计，不能再次除以 20。
const e = { type: 'station', railGrade: 'high_speed', axis: 'ew' } as const;
const type = stationType(e)!;
const design = byType.get(type)!;
const crossingRoad = true;
const draw = crossingRoad ? spanningStations[type] : design.draw;
const geometry = bake(draw, { lod: 'near', mirrored: false, open: false });
const capacity = 32;
const electric = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
geometry.setAttribute('electric', electric);
const mesh = new THREE.InstancedMesh(geometry, materials.near, capacity);
mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(stationYaw(e.axis)).setPosition(8, 0, 9));
electric.setX(0, 1);
mesh.count = 1;
mesh.instanceMatrix.needsUpdate = electric.needsUpdate = true;
mesh.computeBoundingSphere();
```

- 同一类型、LOD、镜像、有效门状态、跨路状态共用一批实例。同一可变 `electric` 缓冲区只能属于一个活动批次。更新 `night.value` 控制昼夜，`electric` 按实例传 0 或 1。批次退役时释放网格与几何，材质由整个库统一释放。不同地块无需重复烘焙。预览器切换时会销毁上一款，最多展示一款。
- 使用默认图集和完工、未废弃状态。可用 `selectSpriteSource` 的 `variantType` 或去掉 `decor-`、`landmark-` 前缀的 `extraSheetId` 和格位核对。普通站图有 30 个变体，严格匹配只取 `station [0,0]`，按类型回退时可由集成方明确选用该代表款。其他风格、施工和废弃状态沿用原逻辑。
- 以地块中心为实例原点。游戏中若原点格中心为 (x,z)，则多格中心为 (x+(size−1)/2,z+(size−1)/2)。基高取场地高程。局部 +Z 为临街或陆侧，偏航为 +Z 转向 +X 的弧度。镜像交给 `bake`，避免实例负缩放。门槛坐标与宽、高、抬升量均已换算为格。镜像先把 u 取反，再将 (u, lift, v) 应用实例矩阵。
- 公交总站、普通站、机场和灯塔有开关门几何。公交车位在局部 x 为 −13.225、−6.175 和 0.875 的三条通道。步行时只创建当前访问的一个空间，返回时释放。地铁站台基面为 −8/20 格，B1 为 −4.6/20 格，灯塔环廊为 20.645/20 格。停车位按 `PARKING_SPECS` 对齐，屋顶承载面高 12.12/20 格，其余地面车位面高 0.12/20 格。停车位转到世界时与地块一起旋转、镜像。
- 地面站本地轨道沿 X，通过两排格中心 z=±0.5。按相邻直轨轴定向。高架站从 `tile.elevated` 读取，`ns` 沿 X，`ew` 沿 Z。站体原点在地面，轨道板 0.36 格，线路中心左右各 0.08 格，台面 0.397 格。勿再整体抬升 0.36 格。跨路版将梯道改为角部升降通道，通道内用位置插值连续改变高度，未模拟独立轿厢及呼梯。车站内采用直轨，弯道不保证与每节车厢对齐。
- 现行 `airWater3d.ts` 飞行锚点没有跟随建筑偏航。机场集成保持 yaw=0，跑道沿 X 且 z=+1.65 格，直升机坪在 (+0.9,0)。模型在镜像时保留该机坪位置。若需要转场，飞行锚点需随同旋转。地面服务区位于航站楼和跑道之间。
- `marina_docks_small` 与 `pier_large` 按实际水面 −0.055 格、基高 0 放置，+Z 接岸。其他临水设施沿用陆地地基，泊位等使用 0.0065 格高的局部水面，−Z 朝水。水池用于遮住未开孔的地面，不随外部水位变化。港口吊臂、系泊船和桩体均留在地块内，邻接航道留给动态船舶。接入时不要叠加旧码头或旧铺装模型。

## 验证边界

测试按独立清单逐项比较 `BUILD_GROUPS`、占地、图集单元及真实图片裁切。对 304 组几何检查顶点、索引、三角形面积、法线和包围盒，做 1,216 次实例变换并核验材质和几何复用。1,136 个检测体覆盖门洞、站台线路、机坪、公交车位、停车面及空泊位等，另测 8 组跨路版本。所有 60 个可视汽车位均按模拟目录核对。另有 296 组门口、阶梯、栈桥和车道步行往返，504 组汽车车位进出组合，含 60 个可视位与 3 个塔库隐藏位，各测四向及镜像。按实车的位置和坡度在车头、车身、车尾做了 30,504 次局部包围盒与近景三角形的相交测试。这是离散抽样，未建立连续物理碰撞或人群避让模型。

实际游戏逻辑测试包括同车两圈公交、停车楼驶入和驶离、两种港口的派车与拆除、高架铁路及地铁线路两站的行程移交、两类码头四个朝向及镜像共 16 次载客往返、地图旋转、暂停与拆除。新增室内测试执行 43 次进入，覆盖四处的四向镜像、拆除、切换飞行、车辆停取、登机及暂停等。八张步行截图由实际 createScene、相机和输入处理在独立测试地图上生成。行程和时间设为指定状态，不代表完整存档的实机游玩。

默认关门未镜像的 38 款合计近景 109,694 个三角形、远景 23,898 个。单款中位数为 2,358 / 663，峰值 7,564 / 1,204。每款一份几何的顶点与索引等数组合计约 8.38 / 1.87 MiB，不包括驱动开销、纹理、实例容量和附加变体。尚未在真机上测量帧率。
