# PROMPTS.md — 直接丢给 Codex 的现成开工指令

进入 `~/runedeck` 启动 `codex` 后，复制下面任意一段话发给它即可开始猛烧。

---

## 方式 A：稳步连烧（推荐：先冲 M1–M3 跑出核心爽感，立刻就能开打！）

> 请先阅读 `AGENTS.md`、`SPEC.md`、`MILESTONES.md` 和 `PROGRESS.md`。
> 现在请按顺序自主完成 **Milestone 1 → Milestone 2 → Milestone 3**（确定性 3×5 棋盘碰撞引擎、元素地形反应矩阵 + 100% 精确实时行动预览、卡牌融合炉 + 12 种符文印记 + 阵纹剑士全套 36 张牌 + 中文优先/Mac 纯键盘可玩界面）。
>
> 严格遵守 `AGENTS.md` 铁律：
> 1. `src/engine/` 零 DOM 依赖、零 `Math.random()`/`Date.now()`，`tsc -p tsconfig.engine.json` 必须全程通过，单文件控制在 400 行以内；
> 2. 默认简体中文，顶部一键切换 `中 / EN`，全程支持纯键盘操作（`1–9` 选牌、方向键选目标、`Enter/Space` 出牌、`E` 结束回合、`Esc` 取消），不依赖触控板右键；
> 3. 每完成一个 Milestone（M1 / M2 / M3）必须补齐该阶段所有 Vitest 单元测试，运行 `npm run typecheck && npm test && npm run build` 全部通过，更新 `PROGRESS.md` 并提交一次独立的 git commit；
> 4. 不要中途停下来问我，直到 M1–M3 全部交付并验收通过。

---

## 方式 B：中段重头戏（连烧 M4–M6：完整三幕肉鸽 + 60 遗物 + 30 怪 + 3 Boss + 三大职业 110+ 张牌）

> 请阅读 `AGENTS.md`、`SPEC.md`、`MILESTONES.md` 和 `PROGRESS.md`。
> 请按顺序自主推进完成 **Milestone 4 → Milestone 5 → Milestone 6**（三幕分支星图/60 遗物/25+ 奇遇事件/商店/自动存档、30+ 怪物与 3 大多阶段 Boss、以及第二职业「元素织者」与第三职业「秘术机关师」共 110+ 张牌与棋盘造物系统）。
> 每完成一个 Milestone 必须补齐完整单元测试，确保 `npm run typecheck && npm test && npm run build` 全绿，更新 `PROGRESS.md` 并独立 commit。不要中途停下询问。

---

## 方式 C：收官大满贯（连烧 M7–M10：视听演出 + 配乐 + 每日/进阶/图鉴/成就 + AI 牌手百局自动平衡 + Chrome E2E 大考）

> 请阅读 `AGENTS.md`、`SPEC.md`、`MILESTONES.md` 和 `PROGRESS.md`。
> 请按顺序自主完成 **Milestone 7 → Milestone 8 → Milestone 9 → Milestone 10**（程序化卡牌纹章与战斗演出/Web Audio 音效与三幕氛围 BGM、每日挑战/Ascension 1–10/全图鉴/20 成就、AI 牌手 150+ 局自动平衡压测与数值调优、生产版 Chrome Playwright E2E 全回归与双语 `README.md`）。
> 每完成一个 Milestone 独立验证全部测试/构建/平衡报告/E2E，更新 `PROGRESS.md` 并提交一次干净的 git commit。

---

## 方式 D：通宵一锅端（额度爆表专用：直接 M1 → M10 全自动通关）

> 请阅读 `AGENTS.md`、`SPEC.md`、`MILESTONES.md` 和 `PROGRESS.md`。
> 请从当前 `PROGRESS.md` 标记的下一个未完成 Milestone 开始，严格按顺序自主推进直至 **Milestone 10** 全部完成。
> 每完成一个 Milestone 必须：
> 1. 补齐该阶段要求的全部 Vitest 单元测试（M9 含 150+ 局 AI 平衡脚本与 5,000 回合混沌压测，M10 含生产版 Chrome Playwright E2E 全套验证）；
> 2. 确保 `npm run typecheck && npm test && npm run build`（以及对应阶段的 `bench:balance` / `test:e2e`）全部退出码为 0；
> 3. 更新 `PROGRESS.md` 记录测试数、指标与验证细节，并做一次独立的 git commit。
> 全程自主做出合理的游戏体验与工程决策，坚持简体中文默认、Mac 纯键盘友好、100% 透明实时伤害预览与零外部素材铁律，不要中途停下询问。
