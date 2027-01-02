# IsoCity 道路选中与高亮调研

**点中道路后，玩家能在保存路名前看清改名会影响哪一段。** 原先右侧写着「连续路段」，地图上却只框住弯道的一格。现在青色细边沿路面两侧延伸，半透明底色保留车道线。高架上的高亮随桥面转弯、爬坡。

## 同类游戏怎样表示操作范围

| 产品与场景 | 一手资料确认的行为 | 对 IsoCity 的启发 |
| --- | --- | --- |
| [《城市：天际线》原版 · Mass Transit 开发日志第 5 篇](https://forum.paradoxplaza.com/forum/threads/cities-skylines-mass-transit-dev-diary-5-hub-buildings-and-intersection-settings.1020573/) | 点击路名可改名。如果系统把一条街拆成几段，玩家可以在信息面板用「Adjust road」重新划定哪些路段属于这条街。 | 改名时需要看清一条街的完整范围，尤其是穿越路口的部分。 |
| [Transport Fever 2 · 替换道路](https://www.transportfever2.com/wiki/gamemanual/streetstracks.html#replacing_existing_streets) | 通常处理两个路口之间的路段，遇到路型变化也会截止。按住 Shift 可缩小范围，受影响的路段会高亮为蓝色。 | 用连续色带显示实际影响范围。换路的截止规则只适用于该操作。 |
| [《城市：天际线》社区模组 TM:PE · 优先通行标志](https://doc.tmpe.me/priority-signs.html#shortcuts) | 按住 Shift 悬停先高亮候选路线。到路口会尝试直行，找不到合适的后续路段时停止。点击后才沿高亮路线设置标志。 | 选中主路时可以穿过路口，同时避开侧向支路。 |
| 《模拟城市》PC 版 · [拆除，手册第 13 页](https://eaassets-a.akamaihd.net/eahelp/manuals/simcity-manuals_PC.pdf#page=7) · [设施选址，第 22–23 页](https://eaassets-a.akamaihd.net/eahelp/manuals/simcity-manuals_PC.pdf#page=12) | 拆除时按住 Ctrl 可选整个路段。诊所、警局和学校选址时，游戏会高亮周边道路，预览设施覆盖范围。 | 查看一条路、拆除一段路和查看服务范围需要分别确定边界。 |

《城市：天际线》原版开发日志通过官方帖的搜索摘要和[同期英文全文转载](https://www.spielerheim.de/forum/index.php?thread/12851-mass-transit-dev-diary-5-verkehrsknotengeb%C3%A4ude-und-kreuzungseinstellungen/)交叉核对。正文说明了如何调整道路范围，未指定点选时的高亮样式。表中的 Shift 路线预览来自模组作者文档。以上为资料核对，未进行实机对比。

## IsoCity 如何确定「这条路」

- [路名编辑器](src/components/game/RoadNameEditor.tsx)区分「连续路段」和「整条绘制路径」。[道路选择](src/components/game/roadSelection.ts)与[改名](src/games/isocity/roadNames.ts)共用范围，同名的其他街道不会一起亮起。
- 格网道路沿当前方向和道路层追踪。十字路口只亮当前方向，立交只亮选中的桥面。自由绘制的道路按同一次绘制的街道标识追踪，避免被路口切分后只亮一小截。
- 同一位置有多条路时，先按点击的层高筛选，再取离点击位置最近的道路中心线。正好点在交点时默认选面板中的第一条匹配道路。点选另一行路名可切换高亮，关闭详情即可清除。建筑、地块沿用原有选框，拆除工具保持自身的操作范围。

## 验证

运行 `npm run test:road-selection` 检查弯桥、坡道、分层、路口分向和改名范围。浏览器中使用独立测试城，在夜间点选跨过地面道路的弯桥，保存路名后旋转、缩放并切换 2D 和 3D。点击同一座弯桥的其他位置仍能看到刚保存的路名。手机触控模拟也验证了在面板里切换高架和地面道路。
