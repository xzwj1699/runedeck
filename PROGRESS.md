# PROGRESS.md — 《弈界牌阵 / RuneDeck》开发进度板

Update this file at the end of every milestone with completed items, test counts, AI balance metrics (M9+), browser E2E notes, and git commit hashes.

## Current Status
- **Next Milestone**: Milestone 9
- **Baseline Scaffold**: Ready (`npm run typecheck`, `npm test`, `npm run build` verified)

## Milestone Checklist
- [x] **Milestone 1**: 确定性引擎骨架、3×5 棋盘碰撞物理与中文纯键盘可玩战斗
- [x] **Milestone 2**: 元素地形反应矩阵 + 100% 精确实时行动预览
- [x] **Milestone 3**: 卡牌融合炉、12 种符文印记与阵纹剑士全套 36 张牌
- [x] **Milestone 4**: 三幕分支星图、60 种遗物、商店/奇遇事件与自动存档
- [x] **Milestone 5**: 30+ 多意图怪物、精英词缀与三大关底多阶段 Boss
- [x] **Milestone 6**: 第二职业「元素织者」与第三职业「秘术机关师」（总计 110+ 张牌）
- [x] **Milestone 7**: 视觉演出升级、程序化卡牌纹章与 Web Audio 音效/配乐
- [x] **Milestone 8**: 每日挑战、进阶难度（Ascension 1–10）、全图鉴与 20 项成就
- [ ] **Milestone 9**: 蒙特卡洛 AI 牌手自动平衡压测与边界大审计
- [ ] **Milestone 10**: 全量生产版 Chrome Playwright E2E 回归与双语 README

## Changelog & Metrics
- *Scaffold initialized*: Vite + TypeScript (dual strict `tsconfig.json` & DOM-free `tsconfig.engine.json`) + Vitest + seeded PRNG baseline.

### M1 · `d245801`

双严格类型检查、22 项 Vitest、生产构建通过。覆盖双方碰撞、连锁、方向意图误伤、胜负锁定及抽弃循环。Chrome 147 实测编号选牌、方向键、Enter、E、U、Esc 和即时双语切换；390px 视口无横向溢出。

### M2 · `10ffba4`

双类型检查、46 项 Vitest、生产构建通过。48 个种子的混合地形上逐目标验证预览与实战的血量、位置、状态、格挡、能量、金币、地形及事件一致，覆盖五种反应。20,000 次预览实测平均 0.00254 ms。Chrome 147 核对刻锋斩预览 16→9，Enter 后目标实际剩余 9 HP。

### M3 · `19d4370`

双类型检查、121 项 Vitest、生产构建通过。36 张剑士牌、12 张中立牌可实战结算。逐个验证 12 枚印记，覆盖 144 组有序融合、催化目标适配及材料原子替换。Chrome 147 中将刻锋斩与裂地猛推合成「裂地·刻锋斩」，确认进入牌组并在新遭遇战实际打出。

### M4 · `4fc1b89`

双类型检查、198 项 Vitest、生产构建通过。50 种子 × 3 幕验证所有节点可达且可抵达首领；60 件遗物逐件验证，26 个双语事件逐分支重放。种子 221 以合法行动走完 36 房间。Chrome 147 中从星图进入战斗并出牌，刷新后单位、手牌和完整序列化状态一致。

### M5 · `f9a8286`

双类型检查、262 项 Vitest、生产构建通过。30 种普通敌人、9 种精英、3 位双阶段首领，逐个验证各阶段意图执行与完整章节池覆盖。Chrome 147 导入从正常路线抵达的第一幕首领存档：聚焦巨岩守卫时正确高亮 D2，显示落石柱 10 HP 及数量上限。

### M6 · `374f864`

双类型检查、357 项 Vitest、生产构建通过。三职业各 36 张牌，另有 12 张中立牌，共 120 张逐张预览与执行；覆盖五类机关的占位、位移、反射、充能、引爆和地形交互。元素织者的 X 费牌按实际能量投射伤害。Chrome 147 逐一确认三职业开局各 10 张牌、专属遗物及机关师前格炮台。

### M7 · `58ca80b`

双类型检查、380 项 Vitest、生产构建通过。120 张程序化卡面、13 种合成音效、三幕及首领两阶段配乐。音效 12 声部、配乐 8 声部封顶。Chrome 147 验证出牌动画实际产生，系统减少动态效果后立即清除；两路音量/静音及手动动态设置可跨刷新保留，390px 战斗视口无横向溢出。

### M8

双类型检查、406 项 Vitest、生产构建通过。239 条双语图鉴、20 项成就、8 种每日变律和每职业 10 阶进阶均有验证。Chrome 147 用英文 Echo 找到中文「回响」；以本地 20261202 进入每日挑战，刷新后保持双变律，结算所得 165 分进入当日榜单。
