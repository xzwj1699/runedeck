# PROGRESS.md — 《弈界牌阵 / RuneDeck》开发进度板

Update this file at the end of every milestone with completed items, test counts, AI balance metrics (M9+), browser E2E notes, and git commit hashes.

## Current Status
- **Next Milestone**: Milestone 2
- **Baseline Scaffold**: Ready (`npm run typecheck`, `npm test`, `npm run build` verified)

## Milestone Checklist
- [x] **Milestone 1**: 确定性引擎骨架、3×5 棋盘碰撞物理与中文纯键盘可玩战斗
- [ ] **Milestone 2**: 元素地形反应矩阵 + 100% 精确实时行动预览
- [ ] **Milestone 3**: 卡牌融合炉、12 种符文印记与阵纹剑士全套 36 张牌
- [ ] **Milestone 4**: 三幕分支星图、60 种遗物、商店/奇遇事件与自动存档
- [ ] **Milestone 5**: 30+ 多意图怪物、精英词缀与三大关底多阶段 Boss
- [ ] **Milestone 6**: 第二职业「元素织者」与第三职业「秘术机关师」（总计 110+ 张牌）
- [ ] **Milestone 7**: 视觉演出升级、程序化卡牌纹章与 Web Audio 音效/配乐
- [ ] **Milestone 8**: 每日挑战、进阶难度（Ascension 1–10）、全图鉴与 20 项成就
- [ ] **Milestone 9**: 蒙特卡洛 AI 牌手自动平衡压测与边界大审计
- [ ] **Milestone 10**: 全量生产版 Chrome Playwright E2E 回归与双语 README

## Changelog & Metrics
- *Scaffold initialized*: Vite + TypeScript (dual strict `tsconfig.json` & DOM-free `tsconfig.engine.json`) + Vitest + seeded PRNG baseline.

### M1

双严格类型检查、22 项 Vitest、生产构建通过。覆盖双方碰撞、连锁、方向意图误伤、胜负锁定及抽弃循环。Chrome 147 实测编号选牌、方向键、Enter、E、U、Esc 和即时双语切换；390px 视口无横向溢出。
