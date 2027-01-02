# IsoCity 市民吐槽（Citizen Feed）调研与可行性方案

> 调研对象：《都市：天际线》1 / 2 的 Chirper（叽喳鸟）市民吐槽流
> 结论：**能做**。isoCity 的写实化模拟已经把"吐槽的事实依据"算出来了（逐地块满意度分量、路段流量/噪声、停车满足率、水电覆盖、治安/事故压力、出行 OD），现在缺的只是一个把数字翻译成市民口吻的**展示层**。
> 本文只做调研与方案分析，不改动现有代码。

---

## 0. 结论先行

| 问题 | 回答 |
|---|---|
| 能不能做 | ✅ 能做。纯展示层，不改任何模拟数值，风险低 |
| 靠什么做 | `state.satisfaction[]`（逐居住地块 5 项分数）＋ `state.realismMetrics` ＋ `tile.sim` ＋ `state.roadStates` ＋ `state.clock` ＋ `state.trips` |
| 要改哪里 | 新增 `src/games/isocity/feedback/`（纯函数，约 500–700 行）；`simulation.ts` 尾部接一行；`GameState` 加 `citizenFeed` 字段；`state.ts` 补一行迁移；新增面板 + 顶栏入口；新增测试脚本 |
| 多久 | P0（8 个话题 + 面板 + 定位 + 单测）≈ 1–1.5 人日（AI 辅助一次写完） |
| 最大风险 | 不是技术，是**信噪比**——天际线自己就被玩家吐槽"刷屏 / 有时胡说"；要用节流、冷却、事实校验来防 |
| 做不到的 | CS2 那种"每个市民一条人生轨迹（Lifepath）"。isoCity 人口按建筑聚合（`building.population`），行人只是视觉实体，没有寿命 / 家庭 / 职业履历；只能做"确定性画像"（姓名 + 住址 + 口头设定的职业） |

---

## 1. 竞品调研：都市：天际线怎么做的

### 1.1 一代：Chirper（2015）

- 屏幕顶端一只蓝色小鸟，市民用类似 Twitter 的短消息（chirp）刷屏。
- 形式：`#话题` ＋ `@对象`（@mayor / @police / @firedepartment）；社区整理的 CHIRP List 把台词分成"开心 / 不满 / 中性"三类，**每一条都标注了触发条件**。
- 触发全部来自模拟状态与事件：缺电、缺水、垃圾堆积、殡葬、生病、噪声、污染、地价、税收、政策、新建筑落成、灾难、里程碑……
- 交互：点 chirp 可以跳到发帖的市民 / 建筑。
- 定位：**解释层**，不改变模拟；作用是把仪表盘上的数字翻译成一句玩家能共情的话。
- 玩家批评（重要教训）：
  - 刷屏、噪音大（社区有专门的 No Nag / 关闭 Chirper 的讨论和订阅）；
  - 会"胡说"：有评测提到某市民一直抱怨没有干净水，实际查了水管和水量都正常；
  - 矛盾：玩家服务明明够，chirp 依然抱怨（CS2 的吐槽：警察数量远超需求，仍有人要求更多警察）。

### 1.2 二代：Chirper ＋ Lifepath（2023）

- Chirper 回归并"更深地融进核心玩法"：市民针对**真实发生的事件**表达快乐 / 不满；"赞"数反映这件事对该市民和其他市民有多重要；可以关注某个市民，在 Lifepath Journal 里看他的住所、职业、幸福度、人生事件（毕业 / 结婚 / 搬家 / 换工作）。
- 市民有 Conditions（Sick / Weak / Unwell…），幸福度 = Well-being ＋ Health，受 教育 / 休闲 / 娱乐 / 医疗 / 邮政 / 财富 等影响。
- 不只是市民，**服务部门也会发 chirp**，例："电力部门：我们的 #电力# 供不应求，不得不从邻居那儿进口一些。赞 74"。

### 1.3 从 CS 提炼的 6 条设计原则（抄什么 / 不抄什么）

| # | 原则 | 说明 | 我们做不做 |
|---|---|---|---|
| 1 | 事实驱动 | 每条吐槽能追溯到某个模拟量，不是随机台词 | ✅ 必须 |
| 2 | 有名有姓 | 市民有名字、住址、职业 → 玩家才会共情 | ✅ 轻量画像 |
| 3 | 可定位 | 点一下跳到地图上的位置 | ✅ 现成有 `navigationTarget` |
| 4 | 正负兼顾 | 有抱怨也有表扬（"楼下新公园太棒了"） | ✅ 建议 7 : 3 |
| 5 | 情绪 / 热度 | 情绪符号 + 点赞数表达"这事有多大" | ✅ 赞数由影响面算 |
| 6 | 不刷屏 / 不胡说 | 节流、冷却、去重、可关闭 | ✅ 硬约束 |

---

## 2. isoCity 现状

### 2.1 已有的反馈渠道（都是"市长视角"）

| 渠道 | 位置 | 形态 | 缺什么 |
|---|---|---|---|
| 顾问面板 | `src/components/game/panels/AdvisorsPanel.tsx` | 9 类顾问（电力 / 供水 / 停车 / 财政 / 治安 / 医疗 / 教育 / 环境 / 就业 / 规划）的"市长公告" | 没有人味：不绑地点、无情绪、无正反馈；只在面板里，无推送感 |
| 顾问消息生成 | `simulation.ts:2441 generateAdvisorMessages` | 每 tick 全图单遍扫描 → 模板拼接 | 全城级口径，落不到"我家门口" |
| 通知 `notifications` | `types/game.ts:292`；`simulation.ts:3441` | 上限 10 条的数组 | **UI 层目前没有读取它**（grep 无消费点），属于沉睡字段 |
| 年鉴 `yearbook` | `types/realism.ts:135`；`simulation.ts:3377-3435` | 每月一条历史 | 月粒度、无口吻 |
| 地块检查器 | `panels/TileInfoPanel.tsx` | 点开看单格详情 | 玩家要自己"翻译"数字 |

一句话：**isoCity 现在是"市长视角的仪表盘"，没有"市民视角的人话"。**

### 2.2 数据盘点（能不能做的关键）

| 数据 | 字段 / 位置 | 能支撑什么吐槽 |
|---|---|---|
| 逐居住地块满意度 | `state.satisfaction[]`：population / commuteMin / serviceScore / envScore / housingScore / score（`realism/urban.ts:277-374`） | "我每天通勤 31 分钟""这片连个诊所都没有" |
| 地块写实指标 | `tile.sim`：accessibility / landValue / noise / pollution / parkingStress（`types/realism.ts:99`） | 噪声、污染、地价、停车压力 |
| 城市写实指标 | `state.realismMetrics`（`types/realism.ts:184`）：peakCongestion / avgCommuteMin / avgNoise / powerRatio / waterRatio / crimePressure / accidentPressure / parkingSatisfactionRate / parkingOverflow / parkingSearchMinutes / transitDailyRidership{…} / monthCrimes / monthAccidents | 全城级抱怨与表扬；按制式说公交 / 地铁 |
| 路段状态 | `state.roadStates`：flow / capacity / speed / freeSpeed / noise（`types/realism.ts:43`） | "XX 路口天天堵" → 能定位到具体路段 |
| 建筑状态 | `tile.building`：powered / watered / abandoned / onFire / constructionProgress / population / jobs | "家里又停电了""隔壁那栋楼荒了三年" |
| 服务覆盖与容量 | `state.services`（police / fire / health / education / power / water 覆盖数组）＋ `serviceNodes.eta` | 覆盖盲区、医院 / 学校爆满 |
| 出行 | `state.trips[]`（origin / dest / destType / mode / weight）＋ cityLife 行人（`homeX/homeY`） | "我每天骑车上班""公交等不到" |
| 时间与天气 | `state.clock`（hour / dayOfWeek / season / weather / isHoliday）＋ `WEATHER_HAPPINESS_PENALTY` | 只在对应天气出现："下雨天站牌连个棚都没有" |
| 月对比 | `state.yearbook[]` | "这个月比上个月还堵" |
| 犯罪 / 事故月计数 | `realismMetrics.monthCrimes / monthAccidents / crimePressure / accidentPressure` | "最近偷车案也太多了吧" |

### 2.3 实测：数据真的都在（不是纸上谈兵）

搭了一个 30×30 的小镇（21 栋有人住宅 + 6 家商店 + 1 条主路 + 电厂水塔 + 公园 + 煤电厂），跑 288 tick（= 3 个游戏日）：

```
3 天模拟耗时：149 ms（含全部写实层）
satisfaction 条数：21
最差居住地块：commuteMin 31.0 / serviceScore 0 / envScore 99.8 / housingScore 52 / score 39.5
realismMetrics：parkingSatisfactionRate 0、parkingOverflow 17.7、parkingSearchMinutes 12.5、
                avgCommuteMin 21.3、avgAccessibility 16.3、avgNoise 0.4、
                powerRatio 1、waterRatio 1、lastTripCount 74
roadStates：26 段；trips 方式分布 bike 136 / car 10 / walk 2
建筑状态：缺电 11 栋、缺水 15 栋、污染 > 20 的地块 2 个
```

→ 即使是最简单的测试小镇，也已经能立刻产出 6–8 条不同话题、不同情绪、可定位的吐槽。**数据不是问题。**

---

## 3. 可行性判断

| 维度 | 结论 | 说明 |
|---|---|---|
| 数据 | ✅ 够用 | 见 §2.2 / §2.3；最缺的"个体市民"用确定性画像补 |
| 性能 | ✅ 无压力 | 挂 L4 / 每日跑；现有 advisor 生成已经是每 tick 全图单遍；新逻辑只读现成数组 |
| 架构 | ✅ 同构现有模式 | 纯函数 ＋ `simulateTick` 尾部拼 state，和 yearbook / satisfaction / parking 完全一样 |
| 存档 | ✅ 简单 | 新字段 `citizenFeed` 在 `migrateGameState` 补默认值；`optimizeStateForSave`（`GameContext.tsx:490`）里保留 ≤ 20 条或清空都行（上限 40 条 ≈ 几 KB） |
| 多人 / 分享 | ✅ 不用管 | 纯派生（tick ＋ tileKey 决定），各客户端算出来一致；不必进 shareState 白名单 |
| 交互 | ✅ 现成 | `navigationTarget` 已能把镜头跳到 `(x, y)`（`Game.tsx:70, 563-565`，小地图在用） |
| 文案 | ⚠️ 工作量在创意不在技术 | 8 话题 × 6–10 条变体 ≈ 60–80 句，可逐期加 |
| 个体人生轨迹 | ❌ 做不到 CS2 级别 | 人口按建筑聚合；`Pedestrian` 有 `homeX/homeY/journey` 但无姓名、年龄、职业；只能做"轻量人设" |
| 多语言 | ⚠️ 先中文 | 与现有 advisor 一致（模拟层硬编码中文）；面板上的静态标签走 gt-next `msg()` |

**结论：能做，建议做，而且值得早做**——写实化层已经把最难的部分（事实）做完了，这个功能只是把事实"说人话"，是投入产出比很高的一块拼图。

---

## 4. 方案设计（建议版）

### 4.1 架构（四层，一个纯函数模块）

```
state（只读）
   │
   ├─ A 事实采集：从 satisfaction / metrics / roadStates / services / clock / grid 抽候选事件
   ├─ B 话题识别：阈值判断 + 冷却 + 节流 + 优先级排序 → 每天最多 N 条
   ├─ C 文案生成：确定性画像（姓名/职业/住址）+ 模板槽位 + #话题 + 赞数
   └─ D 存储呈现：state.citizenFeed（上限 40）→ 顶栏按钮（未读红点）→「市民广场」面板
```

新增 `src/games/isocity/feedback/`：`types.ts` / `detect.ts` / `compose.ts` / `names.ts` / `index.ts`。
全部纯函数、无 `Math.random()`（用 `hash(tileKey|topic|day)` 做确定性变化）。

### 4.2 数据模型

```ts
export type CitizenMood = 'angry' | 'annoyed' | 'worried' | 'happy' | 'proud' | 'neutral';
export type CitizenTopic =
  | 'traffic' | 'parking' | 'noise' | 'pollution' | 'power' | 'water'
  | 'health' | 'education' | 'safety' | 'jobs' | 'housing' | 'leisure'
  | 'weather' | 'life';

export interface CitizenPost {
  id: string;              // `${tick}:${topic}:${x},${y}`
  tick: number;            // 生成时的 tick（排序 / 过期用）
  author: {
    name: string;          // 中文姓名：由住宅地块 hash 稳定生成
    job: string;           // 职业口头设定（由地块等级推导）
    home: { x: number; y: number } | null;
  };
  mood: CitizenMood;
  topic: CitizenTopic;
  text: string;            // 中文正文（带槽位参数）
  hashtag: string;         // #堵车 之类
  likes: number;           // 由影响面算：受影响人口 / 地块数 / 严重度
  locate?: { x: number; y: number };  // 可点击定位；有点位才显示「看看去」
  priority: 1 | 2 | 3;
}
```

`GameState` 新增 `citizenFeed: CitizenPost[]`（上限 40，新的在前）。

### 4.3 话题清单（P0 做 8 个）

| # | 话题 | 触发（只看现成数据） | 示例（真实数据驱动） | 定位 |
|---|---|---|---|---|
| 1 | 停车难 | `parkingSatisfactionRate < 0.75` 或某居住格 `sim.parkingStress > 0.5` | "下班绕了三圈没车位，17 个缺口里就有我一个 #停车难"；`parkingSearchMinutes` → "平均找车位要 12 分钟" | 缺口最大的地块 / 停车场 |
| 2 | 堵车 | 某 `roadStates` 段 `flow/capacity > 1.2` 或 `speed < 0.5 × freeSpeed` | "早高峰这段路 8 分钟没挪窝 #堵车" | 该路段起点格 |
| 3 | 停电 | 居住格 `building.powered === false`，或 `powerRatio < 0.95` | "又停电了！冰箱里的鱼要坏了 #停电" | 该住宅格 |
| 4 | 停水 | 同上 `watered` / `waterRatio` | "水龙头只有一滴水 #停水" | 该住宅格 |
| 5 | 通勤远 | `satisfaction[i].commuteMin > 30`（按地块） | "每天通勤 31 分钟，人都麻了 #通勤" | 该住宅格 |
| 6 | 服务缺失 | `serviceScore < 30` 或覆盖为 0 | "这片连个诊所都没有，发烧只能硬扛 #医疗"（按缺的类别换词：治安 / 消防 / 学校） | 该住宅格 |
| 7 | 噪声 / 污染 | `tile.sim.noise > 40` / `tile.pollution > 30` | "楼下的卡车一晚上没停 #好吵" | 该住宅格 |
| 8 | 正反馈 | `score >= 75` / 刚建成公园、医院 | "楼下新公园太棒了，周末带娃去 #宜居" | 该住宅 / 公园 |

P1 追加：就业失衡（jobs / population）、治安案件（monthCrimes）、事故、天气（heatwave / storm / snow × commuteMin）、月同比（yearbook）、出行方式（trips 的 mode 占比）、"关注市民"。

### 4.4 触发与节流（防刷屏、防胡说）

1. **只在 L4 跑**：`isDayTick`（每日）生成一批；整点（`tick % 4 === 0`）最多补 1 条。不是每 tick。
2. **冷却**：同 `topic` + 同来源格 2 个游戏日内不重复；同 topic 全城 1 日 ≤ 2 条。
3. **每日上限**：每天最多 6 条（可配置），超出的按 priority 截断。
4. **去重**：同 `topic` 且同模板 id，24 小时内不重复。
5. **事实校验**：生成时再读一次来源值；引用的数值必须与当前 state 一致，否则丢弃——这是对 CS "胡说"教训的直接回应。
6. **正负配比**：每日 ≥ 30% 正反馈（有则写，无则跳过，不硬凑）。
7. **确定性**：无 `Math.random()`；模板选择用 `hash01(tileKey + topic + tick)`；单测可复现、各客户端一致。
8. **可关**：设置里加"显示市民吐槽"开关 + 面板内"静音"。

### 4.5 市民画像（轻量人设）

- 姓氏库 + 名字库（新建 `feedback/names.ts`，比如 40 姓 × 60 名）；`hash(tileKey) → 姓名 + 职业`。
- 职业由地块定：住宅 1 级 → "便利店店员 / 外卖骑手"；3 级 → "程序员 / 设计师"（按 `building.level` 简单映射）。
- 同一个 `tileKey` 永远是同一个人，可跨天多次发帖，形成"老熟人"感；不存个体状态，纯函数派生。
- （可选 P1）从 cityLife 的实际 `Pedestrian` 里挑一个当"发帖人"，与屏幕上走的人对上号。

### 4.6 文案模板（结构）

```
{时间/场景} + {事实} + {感受} + #话题 (+ @市长/@部门)

"早高峰的{路名}又堵死了，{X} 分钟挪不动一步，@市长 管管吧 #堵车"
```

- 每话题 6–10 个变体 × 2–3 种情绪；参数槽位：`{n}` `{min}` `{pct}` `{place}`（道路 / 街区名，可由坐标派生区域名）。
- 正文 ≤ 40 字，贴近真实吐槽语气，不堆感叹号。

### 4.7 UI 呈现

- **入口**：顶栏右侧加一个按钮（"市民广场"，带未读红点）；桌面 + 移动端 `MobileTopBar` 同款入口。备选：放侧栏 `panelButtons`（`Sidebar.tsx:729`）。
- **面板**：与 `AdvisorsPanel` 同款的 Dialog 壳；feed 列表。每条卡片：头像圆点（颜色 = 情绪）、姓名 + 职业 + 地址、正文、`#话题`、❤ 赞数、「看看去」定位按钮。
- **定位**：调用 `setNavigationTarget({x, y})`（`Game.tsx` 已有）→ 画布平移并高亮，面板关闭。
- **筛选**（P1）：话题 chip 过滤；"只看抱怨 / 只看表扬"。
- **未读**：`lastReadFeedTick` 存 localStorage；有新的高 priority 帖子就亮红点；默认**不自动弹**（防打扰，不同于 CS 的默认行为）。

### 4.8 数据流与兼容

- `simulateTick` 尾部：`citizenFeed = advanceCitizenFeed(state, nextTick, …)`，旧 feed + 新增条合并，截断到 40。
- `migrateGameState`（`realism/state.ts:282` 附近）：`parsed.citizenFeed = Array.isArray(parsed.citizenFeed) ? parsed.citizenFeed.slice(0, 40) : []`。
- `optimizeStateForSave`（`GameContext.tsx:490`）：建议保留 ≤ 20 条（玩家会想回看）；也可以像 advisor 一样清空。
- `shareState`：不必列白名单（分享 / 蓝图是地形层）。
- 多人房间：纯派生 + 只读 → 不需要同步。

### 4.9 性能预算

- 采集：单遍扫 `satisfaction`（几十到几百条）+ `roadStates`（几百条）→ < 0.2 ms。
- 生成：只在 L4 / 整点；字符串拼接 → < 0.1 ms。
- 对比现有 `generateAdvisorMessages`（每 tick 全图单遍）可忽略。

### 4.10 测试（`scripts/test-citizen-feed.ts`）

- 构造小镇 → 断言触发对应 topic（停车 / 停电 / 通勤 / 服务缺失…）
- 冷却：同 topic 连续两天不重复
- 每日上限：超出的被截断
- 事实校验：手动把来源值改坏 → 该条不生成
- 确定性：同 state 两次调用结果完全相同
- 存档迁移：旧存档无 `citizenFeed` 时补 `[]`
- 正反馈：构造高满意度小镇 → 出现 happy 类帖子
- 回归：并入 `npm run test:realism` 或独立 `test:citizen-feed`

---

## 5. 分期与工作量

| 阶段 | 内容 | 估算 |
|---|---|---|
| P0 | 类型 + 8 话题 detect + 模板 compose + 画像 + feed 存储 + 面板 + 顶栏入口 + 定位 + 开关 + 单测 | 1–1.5 人日 |
| P1 | 正反馈细化、生活流（搬家 / 新店开张）、关注市民、筛选、月同比、天气、出行方式吐槽 | 0.5–1 人日 |
| P2 | LLM 润色（可选）、多语言、@部门、小鸟动画 | 另议 |

---

## 6. 风险与对策

| 风险 | 表现 | 对策 |
|---|---|---|
| 刷屏 | 玩家烦 → 直接关掉 | 每日上限 + 冷却 + 不自动弹 + 开关 |
| 胡说 | 数值不支持却乱说 | 事实校验 + 断言 + 单测 |
| 模板重复感 | 玩久了腻 | 多变体 + 参数 + 确定性轮换；P1 加生活流 |
| 性能 | 每 tick 扫全图 | 只在 L4 跑 + 只读现成数组 |
| 存档膨胀 | 每 tick 都 push | 只 L4 生成 + 上限 40 条 |
| 多语言 | 英文环境显示中文 | P0 与 advisor 一致先中文；P1 再看 gt-next |

---

## 7. 需要拍板的 4 个点

1. 入口：顶栏"小鸟按钮"（更显眼，像 CS）还是侧栏面板按钮（零成本，和 advisor 一起）？
2. 要不要"自动弹最新一条"（CS 默认）还是只亮红点（更不打扰，建议后者）？
3. 正负比例 7:3、每日上限 ≤ 6 条，是否接受？
4. P0 是否接受"不落进 shareState / 多人同步，只跟随本地存档"？

---

## 附：调研来源

- Paradox《Cities: Skylines II Feature Highlight #11: Citizen Simulation & Lifepath》 — https://www.paradoxinteractive.com/games/cities-skylines-ii/features/citizen-simulation-lifepath
- 哔哩哔哩《【中文翻译】城市：天际线 Ⅱ 特色亮点 #11：市民模拟与人生轨迹》 — https://www.bilibili.com/opus/838544922358317076
- Cities Skylines 2 Wiki — Citizens（Happiness 影响因素） — https://cs2.paradoxwikis.com/Health
- Steam 社区指南《CHIRP List》（CS1 chirp 全列表及触发条件） — http://www.shturl.cc/4057ff5c42ed1263b44f165f5e2b42f1
- Kinglink Reviews《Cities: Skylines Review》（chirp 抱怨与实际不符的例子） — https://kinglink-reviews.com/2018/11/23/cities-skylines-review/
- TechRadar《Cities Skylines 2 has created my arch-nemesis…》（CS2 chirp 吐槽与"警察过剩仍抱怨"） — https://www.techradar.com/gaming/consoles-pc/cities-skylines-2-has-created-my-arch-nemesis-and-its-made-me-love-the-game-more
- Steam 社区讨论《No Nag Mod》（关闭 Chirper 的讨论） — http://www.shturl.cc/4a53f7903a75c98fea0b85393a03f170
- 腾讯网《都市：天际线 2 Fami 通评测》（CHIRPER 市民评论的正面/批评作用） — https://view.inews.qq.com/a/20231027A0A20Z00

## 附：代码定位索引

| 事项 | 位置 |
|---|---|
| 顾问消息生成 | `src/lib/simulation.ts:2441-2593`；每 tick 调用 `3438-3439` |
| 月度年鉴（L4） | `src/lib/simulation.ts:3377-3435` |
| 逐地块满意度 | `src/games/isocity/realism/urban.ts:277-374` |
| `ResidentSatisfaction` / `RoadSegmentState` / `RealismMetrics` / `Trip` | `src/games/isocity/types/realism.ts:43, 74, 124, 184` |
| `Notification` / `AdvisorMessage` / `GameState` | `src/games/isocity/types/game.ts:292-305, 307-359` |
| 顾问面板 | `src/components/game/panels/AdvisorsPanel.tsx:44-112` |
| 面板注册与渲染 | `src/components/Game.tsx:529-534, 680-685`；`Sidebar.tsx:729-736` |
| 镜头定位到地块 | `src/components/Game.tsx:70, 563-565, 628`；`CanvasIsometricGrid.tsx:3262-3267` |
| save 裁剪 | `src/context/GameContext.tsx:490-506` |
| tick 定时器 | `src/context/GameContext.tsx:1197-1211` |
| 存档迁移 | `src/games/isocity/realism/state.ts:282-334` |
| 行人实体 | `src/components/game/types.ts:423-476`；调度器 `src/components/game/cityLife/engine.ts` |

---

## 附：实施记录（2026-01-01，P0 已落地）

> 按 §7 推荐默认值实施：入口在顶栏（未读红点）+ 侧栏/移动端/命令菜单；只亮红点不自动弹；正负配额 7:3、每日 ≤6 条；只跟本地存档（不进 shareState、不做多人同步）；「设置开关」简化为面板内的静音未读提醒按钮（localStorage）。

| 层级 | 文件 | 说明 |
|---|---|---|
| 纯函数模块 | `src/games/isocity/feedback/types.ts` / `names.ts` / `detect.ts` / `compose.ts` / `index.ts` | 类型、确定性画像（40 姓×60 名+职业池+片区名）、10 类候选检测（含 verify 事实校验）、12 话题×5–7 条中文模板、`advanceCitizenFeed` 节流推进、`normalizeCitizenFeed` 存档清洗 |
| 状态与模拟 | `src/games/isocity/types/game.ts`、`src/games/isocity/realism/state.ts`、`src/lib/simulation.ts`、`src/context/GameContext.tsx` | `GameState.citizenFeed: CitizenPost[]`、`activePanel` 增 `'citizen'`；初始值 `[]`、旧存档迁移补齐、脏条目清洗；`simulateTick` 尾部 L4 调 `advanceCitizenFeed` 并回写；存盘裁剪至 20 条 |
| UI | `src/components/game/panels/CitizenFeedPanel.tsx`、`citizenFeedStore.ts` | 「市民广场」Dialog：情绪色头像+姓名/职业/片区/时间、正文、话题、点赞、「看看去」定位；头部统计条；面板内静音开关；导出顶栏按钮 `CitizenFeedButton`（未读红点、9+ 封顶） |
| 入口接线 | `Game.tsx`、`TopBar.tsx`、`Sidebar.tsx`、`MobileToolbar.tsx`、`CommandMenu.tsx`、`panels/index.ts` | 两处渲染面板并接 `setNavigationTarget` 定位；顶栏 RCI 与「更多」之间加入口；侧栏/移动端面板列表/命令菜单（关键词：市民、吐槽、反馈、chirper…） |
| 测试 | `scripts/test-citizen-feed.ts`、`package.json`（`test:citizen-feed`） | 39 条断言：初始/迁移清洗、无居民不生成、非整点不评估、verify 拒假、日切≤3/整点≤1、每日≤6、同话题每日≤2、2 日冷却、文案 96 tick 去重、正反馈配额、滚动上限 40、确定性、模板槽位全填充、simulateTick 3 天集成 |

**验证结果**：`npx tsc --noEmit` 0 错误；`npm run test:citizen-feed` 39/39 通过；`npm run test:realism` 142/142 回归通过；改动文件 ESLint 0 告警。集成城 3 天产出 18 条真实发言（含停电/停水/上学难等）。

---

## 附：实施记录（2026-01-01，P1 已落地）

| 能力 | 数据来源（事实校验 verify 同步实现） | 触发条件 / 节流 |
|---|---|---|
| 就业失衡 `#找工作` / `#招工难` | `stats.population` / `stats.jobs` | 人口 ≥ 60 且 岗位/人口 < 0.5 → 找不到工作；> 1.8 且岗位 ≥ 20 → 招工难 |
| 治安案件 `#治安` | `realismMetrics.monthCrimes` / `crimePressure` | 本月案件 ≥ 1 且（压力 ≥ 25 或案件 ≥ 3） |
| 交通事故 `#交通事故` | `realismMetrics.monthAccidents` / `accidentPressure`，定位最忙路段 | 本月事故 ≥ 3，或 ≥ 1 且压力 ≥ 20 |
| 天气 `#热浪` / `#暴雨` / `#下雪` | `clock.weather` + `avgCommuteMin` | 仅 heatwave / storm / snow；平均通勤 ≥ 5 分钟用带 `{min}` 的通勤版模板，否则用 plain 版；同地块 2 日冷却 |
| 出行方式 `#堵车` / `#绿色出行` / `#慢行城市` | `trips`（非货运，按 weight 算分担） | 样本 ≥ 10 人次：私家车 ≥ 65% → 吐槽；公交 ≥ 50% → 点赞；步行+骑行 ≥ 40% → 点赞 |
| 月同比 `#月底盘点` / `#通勤` / `#新邻居` / `#舍不得` | `yearbook` 相邻两月（满意度 / 平均通勤 / 净迁移） | 仅每月 1–3 日评估，取最显著的一项；`cooldownTicks = 96×25` 保证一月最多 1 条 |
| 生活流 `#新店开张` / `#新盘开工` / `#新厂开工` | `devQueue` 中 `status === 'built'`（当天获批动工的项目） | 每类每天最多 1 条、每天合计 ≤ 2 条，确定性哈希抽签约 55% 命中；冷却 30 天 |
| 正反馈细化 `#医疗` / `#教育` / `#平安城市` / `#好环境` | `stats.health / education / safety / environment` | 分项 ≥ 80（环境 ≥ 85）时按天哈希挑一项，mood = `proud`；每天最多 1 条 |
| 筛选 | `CitizenFeedPanel` | chips：全部 / 吐槽 / 表扬 / 关注（带关注数）/ 每个出现过的话题（带条数）；选中话题滚出 feed 时自动退回全部 |
| 关注市民 | `citizenFeedStore`（localStorage `isocity_citizen_feed_followed`） | 卡片「关注 / 已关注」，key = 住宅地块 `x,y`（与姓名同源，同一地块永远是同一人）；上限 60；被关注市民的帖子加琥珀色细描边；「关注」筛选只看 TA 们 |

**实现要点**
- `CitizenCandidate` 新增 `variant`（文案变体，compose 的 `VARIANT_TEMPLATES` 共 23 组：天气 6、就业 2、案件 1、出行 3、月报 4、生活流 3、好评 4）与 `cooldownTicks`（缺省 192）；`CitizenTopic` 新增 `accident`；`CitizenFeedView` 扩为 `Pick<GameState, … | 'clock' | 'trips' | 'devQueue' | 'yearbook' | 'stats' | 'day'>`，`simulateTick` 尾部传入对应新值。
- 全部文案仍集中在 `compose.ts`，检测层只给 `variant + params + hashtag + verify`。

**验证结果**：`npx tsc --noEmit` 0 错误；`npm run test:citizen-feed` 84/84 通过（P1 新增 45 条：各话题检测与 verify 拒假、6 种天气变体、月报选取与 25 天冷却、三类生活流、四类好评、23 个变体全覆盖 × 30 天无槽位残留）；`npm run test:realism` 142/142 回归通过；改动文件 ESLint 0 告警。34 天真实小镇探针：40 条 feed 中出现 `#暴雨`×3、`#下雪`×3、`#慢行城市`×4 等 P1 内容，文本无模板残留。
