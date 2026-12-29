# IsoCity 写实化改造方案（单人 · 无限金币 · 真实世界模拟）

> 读者：工程（§1–§2、§3 结算顺序、§5）、策划/数值（§3 公式、§4 调参面、§8）、美术（§6）、QA（§8）
> 主目标：建立真实世界的因果回流——出行 ↔ 拥堵 ↔ 可达性 ↔ 地价 ↔ 开发 ↔ 满意度。
> 次要目标（按权重排序）：① 造景表达与零成本试错 ② 时空质感（天气/日历/季节）③ 可解释性（图层/地块检查器）。

## 0. 范围锁定与变更记录

| 项 | 锁定值 | 来源 |
|---|---|---|
| 目标玩家 | 单人、自己玩、无经济压力 | 用户给定 |
| 资金 | 保留 `INFINITE_MONEY = 999_999_999_999`，不扣费、不破产、不失败 | 用户给定；`src/lib/money.ts:9` |
| 时间尺度 | 真实 `1 tick = 15 分钟`，分层步进 | 用户给定 |
| 写实强度默认 | `realistic`（写实），提供 casual / realistic / hardcore 预设与单项开关 | 用户给定 |
| 平台 | Web（Next.js 16 + 原生 Canvas 2D），桌面为主，保留移动端兼容 | 项目给定 |
| 单局时长 | 单次 20–60 分钟布置/观察，跨天存档，长线开放 | 设计假设 |
| 成功信号 | 「每条因果都解释得通」+「我想再调一处路况/规划」+「这张画面想留下来」 | 设计假设 |

**范围变更**：此前讨论的经济约束、里程碑解锁、债务与破产、失败惩罚全部移出范围；造景辅助线（撤销/笔刷/拍照/蓝图/一物多形）保留为并行线。

**幻想与核心循环**：拥有一座按真实城市规律自己运转、可被观察和精细调校的活城市。
- 即时循环（秒）：选工具 → 落位/改路 → 车流与行人立刻按新路权重算 → 想再调一处。
- 单局循环（分钟）：布置片区 → 快进观察通勤高峰与拥堵演化 → 用图层/检查器找瓶颈 → 改路网或用地 → 看因果回流。
- 元循环（天）：跨日/跨季观察地价分化、年鉴叙事、天气与节庆 → 截图或存蓝图。

---

## 1. 统一时钟与分层步进

### 1.1 时间基准

| 量 | 定义 | 来源 |
|---|---|---|
| `TICK_MINUTES` | 15 分钟 / tick | 用户给定 |
| `TICKS_PER_DAY` | 96 tick = 24×60/15 | 推导 |
| `TICKS_PER_MONTH` | 2880 tick = 96×30（沿用现有 30 日/月、12 月/年） | 推导 + `simulation.ts:2863` |
| `TICKS_PER_YEAR` | 34560 tick | 推导 |
| `hour` | `Math.floor((tick % 96) / 4)`，0–23 | 推导 |
| `minute` | `(tick % 4) * 15`，取值 0/15/30/45 | 推导 |
| `dayOfWeek` | 由累计日数 `Math.floor(tick / 96)` 取模 7，0=周一 | 设计建议 |
| `season` | 由 `month` 映射：3–5 春、6–8 夏、9–11 秋、12–2 冬 | 设计建议 |
| `START_YEAR` | 2026 | 给定，`simulation.ts:4` |

`speed` 为 0 时暂停。普通、快速、极速三档每步分别为 2000、1000、500 毫秒，一昼夜分别为 192、96、48 秒。清晨 04:00–08:00 和傍晚 17:00–21:00 渐变光照。保留「跳到次日清晨 / 锁在黄昏」快捷按钮。

施工每步推进一次，所需步数为 `ceil(4 × √占地格数)`。水电条件满足时，普通档下 1×1、2×2、3×3、4×4 建筑从开工到完工约需 8、16、24、32 秒。分区开发申请仍按日审批，等待审批的时间另计。

### 1.2 分层调度表（Resolution schedule）

| 层 | 频率 | 触发条件 | 计算内容 |
|---|---|---|---|
| L0 渲染 | 每帧 rAF | — | 车辆/行人位置插值、天气粒子、灯光渐变、云、烟花 |
| L1 施工与交通 | 每 tick（15 min） | 每 tick | 施工进度、完工投用、车辆行驶、OD 出行生成与到达、路段流量累计、信号灯相位 |
| L2 环境与设施 | 每 4 tick（1 h） | `tick % 4 === 0` | 沿路等时圈与容量、污染风向平流、噪声场、水电供需 |
| L3 土地与经济 | 每 96 tick（1 日） | `tick % 96 === 0` | 可达性/地价、开发申请队列、升级/废弃、人口岗位汇总 |
| L4 报告与年鉴 | 每月首日 | `day === 1 && tick % 96 === 0` | 月度年鉴；历史曲线保持季度采样（现有 `simulation.ts:2886`） |

### 1.3 单 tick 内结算顺序（固定，不可调换）

1. 时钟推进 → 派生 `hour / minute / dayOfWeek / season / isHoliday`
2. 天气状态机（由季节 + 确定性种子决定，输出 `weatherIntensity`，影响 L1 速度与 L2 需求）
3. **L1 施工与交通** 先检查水电并推进施工，完工当步更新人口和岗位。按上一 tick 的 `roadStates.speed` 推进现有 trip → 结算到达 → 生成本 tick 新 trip → 计算新 `flow` 与 `speed` 写入 `roadStates`（供下一 tick）
4. **L2（仅整点）** 沿路等时圈与容量 → 污染/噪声
5. **L3（仅每日）** 处理既有建筑的升级与废弃、可达性与地价、开发申请队列。新批准的工地从下一步开始施工。
6. 事件解析（事故/火灾/停水停电，按实际响应时间与能力，不按纯概率）
7. 空间化满意度与环境评分（按居民所在格加权）
8. 年鉴与通知（沿用现有 10 条上限，`simulation.ts:2880`）
9. **资金不变量**：`newStats.money = INFINITE_MONEY`（保留 `simulation.ts:2826` 语义；`income/expenses` 仍计算用于展示与年鉴）

### 1.4 边界、上下限与溢出

| 状态量 | 下限 | 上限 | 到达边界的行为 |
|---|---|---|---|
| `roadStates.flow` | 0 | `2.5 × capacity` | 超出截断，记录 `congestion_overflow` 事件 |
| `roadStates.speed` | `0.15 × freeSpeed` | `freeSpeed` | 下限保证车辆永不死锁为 0 |
| `serviceNode.η` | 0 | 1 | `capacity = 0` 时 `η = 0` 并标记未投运 |
| `tile.landValue` | 10 | 100 | 由现有 `[10, 90]` 放宽，给高密中心留空间 |
| `tile.noise / pollution` | 0 | 100 | 污染质量守恒扩散保留，叠加风向平流 |
| `Sat_i` | 0 | 100 | 无限金币下不触发失败、不强制拆迁 |
| `devQueue` | 0 | 200 条 | 超出按 `score` 淘汰末位，防止内存膨胀 |

---

## 2. 数据层（可施工接口）

新增到 `src/games/isocity/types/`，`GameState` 增加对应字段；`stats / budget / services` 保持字段兼容以保证旧存档迁移。

```ts
type Season = 'spring' | 'summer' | 'autumn' | 'winter';
type Weather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'heatwave';
type TripMode = 'walk' | 'bike' | 'transit' | 'car';
type DestType = 'job' | 'shop' | 'school' | 'park' | 'home';

interface WorldClock {
  tick: number;                 // 累计 tick，1 tick = 15 min（唯一权威时间）
  hour: number;                 // 0..23，派生，不单独存档
  minute: 0 | 15 | 30 | 45;     // 派生
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  season: Season;
  isHoliday: boolean;
  weather: Weather;
  weatherIntensity: number;     // 0..1
}

interface RoadSegmentState {
  flow: number;                 // 本 tick 等效车辆数
  capacity: number;             // q_cap，由道路等级给出
  speed: number;                // 本 tick 实际速度（格/tick）
  freeSpeed: number;            // v_free，由道路等级给出
  noise: number;                // 0..100
}

interface ServiceNode {
  x: number; y: number;
  type: 'police' | 'fire' | 'health' | 'education' | 'power' | 'water';
  capacity: number;             // 服务容量（人·日）
  load: number;                 // 当前等时圈内服务人口
  etaCache: Map<string, number>; // tileKey -> 通行时间(min)，按路权计算
  validUntilTick: number;       // 缓存失效标记
}

interface Trip {
  id: number;
  originX: number; originY: number;
  destX: number; destY: number;
  destType: DestType;
  mode: TripMode;
  departTick: number;
  path?: TileCoord[];
}

interface TileSim {
  accessibility: number;        // 0..100
  landValue: number;            // 10..100
  noise: number;                // 0..100
  pollution: number;            // 沿用现有 Tile.pollution
  developScore: number;         // 预期收益，供开发队列排序
}

interface DevApplication {
  tileX: number; tileY: number;
  zone: ZoneType;
  building: BuildingType;
  score: number;
  status: 'queued' | 'approved' | 'rejected' | 'built';
  rejectReason?: string;
}

interface ResidentSatisfaction {
  tileKey: string;
  population: number;
  commuteMin: number;
  serviceScore: number;
  envScore: number;
  housingScore: number;
  score: number;                // 0..100
}

interface YearbookEntry {
  year: number; month: number;
  avgCommuteMin: number;
  airQuality: number;
  incidents: number;
  avgResponseMin: number;
  inMigration: number;
  outMigration: number;
  population: number;
}
```

`GameState` 新增：`clock: WorldClock`、`roadStates: Record<string, RoadSegmentState>`、`serviceNodes: ServiceNode[]`、`trips: Trip[]`、`devQueue: DevApplication[]`、`satisfaction: ResidentSatisfaction[]`、`yearbook: YearbookEntry[]`。顶层 `hour` 保留但只由 `clock.hour` 写入，避免 UI 大改；`tick` 语义由「1 日」改为「15 分钟」（迁移见 §5）。

---

## 3. 规则层：符号公式、算例与调参面

> 约定：所有系数均为**设计建议·待原型调参**，不是实测或竞品数据；`给定` 仅用于源码或用户明确给出的数值。

### 3.1 作息与 OD 出行生成（L1）

```
N_trip(i, t) = pop_i × p_depart(hour, dayType) × weatherFactor(weather)
P(dest j | origin i) ∝ Capacity_j^γ / C(i,j)^δ
U_mode = −β × C_mode + α_mode，取 argmax
```

- `p_depart`：作息曲线，工作日 7–9 通勤高、12–13 午间中、17–19 返程高，周末 10–18 平缓，夜间趋近 0（数值表待调参）。
- `C_mode`：广义成本（§3.2）；`α_car` 含停车成本，`α_transit` 含换乘惩罚，`α_walk/bike` 受距离上限约束。

**算例（推导）**：住宅 `pop_i = 100`，工作日 `hour = 8`，`p_depart = 0.25`，晴天 `weatherFactor = 1.0` → `N_trip = 25` 人次/tick（15 分钟窗口）。若 40% 选自驾 → 10 辆车进入路网。

### 3.2 路段速度与拥堵（L1，BPR 形态）

```
v = v_free / (1 + α × (q / q_cap)^β)，夹逼 v ∈ [0.15 × v_free, v_free]
C_mode = Σ_l (len_l / v_l) + T_signal × n_signal + T_transfer × n_transfer + P_parking
```

- `v_free / q_cap` 由 `ROAD_TYPE_META` 扩展字段给出（各道路等级的具体值待调参）。
- 交通量反馈：本 tick `flow` 决定 `speed`，`speed` 决定下一 tick 的 `C_mode`，从而改变寻路结果。

**算例（α=0.15, β=4，设计建议值）**：
- `q = q_cap = 20` → `v = 1.0 / (1 + 0.15×1⁴) = 0.87 v_free`
- `q = 30`（1.5 倍）→ `v = 1.0 / (1 + 0.15×1.5⁴) = 0.57 v_free`
- 车流涨 50%，速度掉 34%，行程时间涨 53%，触发自动分流。

### 3.3 沿路等时圈、容量与响应时间（L2）

```
ETA(tile) = Dijkstra(roadGraph, serviceNode, cost = 通行时间)
covered = ETA(tile) ≤ T_max(type)
η = min(1, capacity / max(1, load))
T_respond = ETA(incident) / v_actual + T_dispatch
P_extinguish = clamp(1 − (T_respond − T_golden) / T_decay, 0, 1) × η × waterFactor
```

- 路权：行人可走步行街/自行车道/鹅卵石路，消防车与救护车仅机动车道；不跨水域与高速（桥/匝道除外）。
- 替换现有 `SERVICE_CONFIG` 的欧氏 `rangeSquared`（`simulation.ts:1300`）与 `fireCoverage / 300` 概率（`simulation.ts:2566`）。

**算例**：消防站 `capacity = 8000`，等时圈内 `load = 12000` → `η = 0.667`；事故点 `ETA = 12 min`，`T_golden = 8`、`T_decay = 20`、有水 → `P_extinguish = (1 − 4/20) × 0.667 × 1 = 0.533`。

### 3.4 可达性、地价与开发竞标（L3）

```
A_i = Σ_k w_k × exp(−C(i,k) / τ)          // k: 就业/商业/学校/车站/公园
L_i = clamp(L_base + a·A_i + b·E_i + c·F_i − d·N_i, 10, 100)
S_i = L_i × F_i − (C_build + C_op)
F_built = clamp(round(S_i / unitProfit), 1, F_i)
```

- `E_i` 环境（污染/绿地/水景）、`F_i` 容积率上限、`N_i` 噪声。
- 每日按 `S_i` 降序进入开发队列，批准上限 `K_day`，未批准顺延；拒绝原因写入 `DevApplication.rejectReason`，由地块检查器展示（复用 `getDevelopmentBlockers`，`simulation.ts:4039`）。
- 替换现有全局需求公式（`simulation.ts:2088-2110`）与 `baseSpawnChance = 0.05` 骰子（`simulation.ts:2512`）。

**算例（L_base=30, a=0.4, b=0.2, c=0, d=0.1）**：
- 中心 `A=60, E=70, N=20` → `L_i = 30 + 24 + 14 − 2 = 66`
- 远郊 `A=10, E=85, N=5` → `L_i = 30 + 4 + 17 − 0.5 = 50.5`
- 中心 `F_i=3` 时 `S_i = 198 − (C_build + C_op)`，显著高于远郊，自然形成密度分化。

### 3.5 空间化满意度（L3）

```
Sat_i = w_c·(100 − min(100, commute_i)) + w_s·serviceScore_i
      + w_e·envScore_i + w_h·housingScore_i − w_n·noise_i
Sat_city = Σ(pop_i × Sat_i) / Σ pop_i
```

替换现有全网格平均覆盖率（`calculateAverageCoverage`，`simulation.ts:2169`）与全城 happiness 加权（`simulation.ts:2141`）。空地与水域不参与平均。

### 3.6 环境与管网（L2）

```
P'(x,y) = P(x,y)·(1 − d) + Σ_neighbor P_n·d/4 + windDrift(P, wind)
N_i = Σ_s E_s / (1 + dist(i,s)²) × roadFactor
ratio = min(1, Supply_total / Demand_total)
powered = (ratio ≥ 1) || deterministicRation(ratio, tileKey)
```

- 保留现有质量守恒扩散（`simulation.ts:2704-2737`），叠加风向平流（可复用 `CLOUD_WIND_ANGLE`，`constants.ts:373`）。
- 水电从「半径内有源即无限」改为总量供需 + 管网负载；不足时按片区确定性轮流限电，避免全城同时闪断。
- 天气影响：`rain/storm` 降 `freeSpeed`、`heatwave` 抬升用电需求、`snow` 触发除雪车与降速。

### 3.7 冲突与优先级（当两个系统触碰同一值）

1. `weatherIntensity` 先于所有速度/需求计算生效。
2. `roadStates.speed` 在 L1 内先用于推进、后用于更新，避免同一 tick 自引用。
3. 地价的 `a·A_i` 与 `b·E_i` 先算，`− d·N_i` 后扣，最后统一夹逼到 `[10,100]`。
4. `powered / watered` 的供水/供电总量判定先于建筑施工与废弃判定。
5. 满意度计算永远在事件解析之后，保证事故影响进入当日年鉴。

---

## 4. 调参面（集中到 `src/games/isocity/config/realism.ts`）

规则代码只读配置；「轻松 / 写实 / 硬核」是预设覆盖表，不改写规则文本。

| 字段 | 类型 | 单位 | 默认 | 有效范围 | 来源 |
|---|---|---|---|---|---|
| `TICK_MINUTES` | int | min | 15 | 固定 | 用户给定 |
| `speedIntervalMs[1..3]` | int[] | ms | 2000 / 1000 / 500 | 500–2000 | 普通 / 快速 / 极速 |
| `bprAlpha` | number | — | 0.15 | 0.01–1 | 设计建议·待调参 |
| `bprBeta` | number | — | 4 | 1–8 | 设计建议·待调参 |
| `roadLoadCapMultiplier` | number | — | 2.5 | 1.5–5 | 设计建议·待调参 |
| `minSpeedRatio` | number | — | 0.15 | 0.05–0.4 | 设计建议·待调参 |
| `gravityGamma` | number | — | 1.0 | 0.5–2 | 设计建议·待调参 |
| `gravityDelta` | number | — | 2.0 | 0.5–4 | 设计建议·待调参 |
| `accessibilityTau` | number | min | 20 | 5–60 | 设计建议·待调参 |
| `landValueBase` | number | 分 | 30 | 10–90 | 设计建议（原 50 给定，可对齐） |
| `landValueMin / Max` | int | 分 | 10 / 100 | — | 上限由 90 放宽 |
| `devApprovalsPerDay` | int | 栋/日 | 12 | 1–100 | 设计建议·待调参 |
| `fireGoldenMinutes` | number | min | 8 | 3–20 | 设计建议·待调参 |
| `fireDecayMinutes` | number | min | 20 | 5–60 | 设计建议·待调参 |
| `serviceCapacityByType` | Record | 人·日 | 按类型表 | — | 开放问题（M2 前定） |
| `realismIntensity` | enum | — | `realistic` | casual / realistic / hardcore | 用户给定 |
| `disastersEnabled` | boolean | — | true | — | 现有给定，`simulation.ts:1279` |

`casual` 放宽拥堵与容量系数；`hardcore` 收紧响应时间与限电影响，但**任何档位都不影响 `INFINITE_MONEY`**。

---

## 5. 存档、迁移与埋点

- `gameVersion` 递增；`GameContext.tsx` 迁移链追加 `vN → vN+1`：
  - 旧 `tick`（1 tick = 1 日）乘 96 转为新 tick，保证日历日期不跳变；`hour` 由新 tick 派生并对齐到旧值（正午 12）。
  - 新增 `clock`（由新 tick 派生）、`roadStates`（空初始化，首 tick 建立）、`serviceNodes`（从现有 `services` 重建）、`devQueue = []`、`satisfaction = []`、`yearbook = []`。
- `shareState.ts` 的 `compressGameState` 纳入新字段并写入版本标记，旧分享链接按迁移链降级解析。
- 本地年鉴埋点（不上传）：`trip_generated`、`road_congestion_peak`、`dev_approved`、`dev_rejected`、`service_overload`、`incident_response_time`、`power_shortage`、`satisfaction_snapshot`。

---

## 6. 并行造景线与 UI 增补

**造景并行线**（与写实线解耦，可先落地）：
1. 撤销栈（Ctrl-Z，覆盖放置/拆除/分区/刷子）、Alt 拖拽平移、框选复制粘贴、单栋旋转/镜像、连续笔刷。
2. 拍照模式（隐藏 UI、自由相机、锁时刻/天气、胶片色调、PNG 与壁纸尺寸导出）。
3. 一物多形：34 项装饰按落位变体（贴建筑→窗台花箱 / 贴墙→攀援 / 临水→睡莲；长椅朝向道路或水）。
4. 蓝图库：把满意街区存为可复用印章；多槽存档 + 缩略图 + 备注。

**写实信息 UI**：
- 新增图层：交通拥堵（`speed / freeSpeed`）、地价、噪声、可达性（扩展到 `OverlayMode`，`components/game/types.ts:530`）。
- 地块检查器升级：显示 `A_i / L_i / S_i / N_i / ETA`、`η`、开发排队原因。
- 城市年鉴：月度平均通勤、空气质量、事故响应、迁入迁出、人口变化。
- 设置面板：写实强度滑杆 + 单项开关（沿用 `disastersEnabled` 模式）。
- 视觉：雨（路面反光、打伞、水花）、雪（屋顶积雪、车辙）、春秋（樱花/落叶）。

---

## 7. 里程碑与依赖顺序

| 里程碑 | 内容 | 完成判定 |
|---|---|---|
| M1 | 统一时钟、分层调度器、配置中心、存档迁移、图层框架 | §8 测试 1、2、9、10 通过 |
| M2 | 沿路路权图、等时圈缓存、服务容量、响应时间 | §8 测试 3、4 通过 |
| M3 | 作息曲线、引力分配、模式选择、BPR 速度、拥堵反馈 | §8 测试 5、6 通过 |
| M4 | 可达性/噪声/地价、开发申请队列、密度分化 | §8 测试 7 通过 |
| M5 | 空间满意度、管网容量、天气影响模拟、城市年鉴 | §8 测试 8、9 通过 |
| M6 | 造景并行线（撤销/笔刷/拍照/蓝图/一物多形） | 手感验收通过 |

---

## 8. 验收测试（可执行判定）

1. **时钟**：speed=1 运行 96 tick，日历精确 +1 日，`hour` 回到起点，光照与 `hour` 一致；跨月/跨年无跳变。
2. **分层**：用计数器断言 L2 仅在 `tick%4===0`、L3 仅在 `tick%96===0` 触发；70×70 满载下记录单 tick 耗时 P95（预算见 §9 开放问题）。
3. **沿路覆盖**：服务点与住宅直线够近但被水域/高速隔断 → `covered=false`；补桥后 `covered=true`。
4. **容量**：`cap=8000, load=12000` → `η=0.667`；新增同类服务点后 `η` 回升。
5. **拥堵**：`α=0.15, β=4` 下 `q=20 → v=0.87 v_free`、`q=30 → v=0.57 v_free`；`q ≥ 2.5 q_cap` 时 `v ≥ 0.15 v_free`。
6. **OD 作息**：7–9 与 17–19 出行量显著高于 2–5；周末曲线与工作日不同；封主干道后车流自动改道、行程时间先升后回落。
7. **地价分化**：相同参数下中心地价与建成密度显著高于远郊；移动车站后周边地价按公式在 3 游戏日内跟随变化。
8. **满意度**：全城满意度按人口加权，增减空地/水域不改变结果。
9. **资金不变量**：全流程任意时刻 `stats.money === INFINITE_MONEY`，不因拥堵、容量、灾害、限电扣费或触发失败。
10. **兼容**：旧存档导入后日历日期不变、无字段缺失；旧分享码可解析。

---

## 9. 评审摘要与开放问题

**阻断**：无。时钟、结算顺序、边界、资金不变量已闭合。

**重要**：
- 性能预算未定：70×70 = 4900 格，等时圈必须按街区锚点缓存 + 增量失效，禁止每 tick 全图 Dijkstra。需在 M2 前确定单 tick ms 上限。
- 旧存档 tick 语义重解释需双向验证（旧→新→导出→再导入）。
- 所有 BPR / 引力 / 地价系数均为设计建议，必须在 M1–M3 后用可运行原型调参，不得直接视为最终数值。

**轻微**：移动端沿用现有降载策略（`PEDESTRIAN_MAX_COUNT_MOBILE` 等）降低 L1/L2 频率。

**开放问题（带责任人）**：
| 问题 | 责任人 | 截止 |
|---|---|---|
| 单 tick 性能预算 ms 与等时圈缓存失效粒度 | 工程 | M1 前 |
| 各服务类型 `capacity` 具体表 | 策划 | M2 前 |
| 作息曲线 `p_depart` 与天气概率表具体数值 | 策划 + 原型实测 | M3 前 |
| `hardcore` 档是否允许满意度影响废弃率（仍不影响资金） | 设计负责人 | M5 前 |

---

## 10. 下一步建议

先落地 **M1（时钟 + 分层调度 + 配置中心 + 迁移）**，并同步做一个带调参面板的最小原型验证 `α / β / τ / K_day` 四个最敏感系数——手感与拥堵曲线能否成立，靠可运行 demo 裁决，不靠文档措辞。M1 通过后依次推进 M2→M3，此时城市会第一次出现「改一条路，半小时后另一个片区的地价跟着变」的真实因果回流。
