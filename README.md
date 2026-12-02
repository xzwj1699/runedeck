# 弈界牌阵 · RuneDeck

在一块三行五列的棋盘上，落点和伤害一样重要。选一名英雄，带十张牌出发，沿三幕分岔地图挑战首领。试着把敌人推上尖刺，再看它会不会撞墙。出牌前就能知道答案。

RuneDeck is a browser-based tactical deckbuilder. Lead a ten-card deck through three branching acts. On its 3×5 board, a push can send a foe over spikes and into a wall. Select the card and target to see exactly where the foe will land and how much health it will lose.

## 快速开始 · Quick start

使用 Node.js 与 npm，项目已在 Node.js 24 上验证。With Node.js 24 and npm installed, run the following commands in the repository.

```sh
npm ci
npm run dev
```

打开终端显示的地址，默认是 [localhost:5174](http://localhost:5174)。首次进入为简体中文，页首的 **中 / EN** 可随时切换语言，并保留当前手牌与选中目标。

Open the address printed by Vite. Choose **New expedition**, or enter a numeric seed to replay the same route. The language toggle works mid-turn. Sound, music and reduced motion are available in Settings.

## 操作速查 · Controls

| 按键 / Key | 简体中文 | English |
| --- | --- | --- |
| `1`–`9` | 选择对应手牌，查看行动预览 | Select a hand card and open its action preview |
| `→` / `↓` / `Tab` | 选牌后切到下一个合法目标 | Cycle to the next legal target |
| `←` / `↑` / `Shift+Tab` | 切到上一个合法目标 | Cycle to the previous legal target |
| `Enter` / `Space` | 确认出牌或激活聚焦的按钮 | Play the selected card or activate a focused button |
| `Esc` | 取消选牌或关闭弹窗 | Cancel selection or close a dialog |
| `E` | 结束回合，执行敌方预告 | End the turn and resolve enemy intents |
| `U` | 打开或关闭牌堆，可切换牌组、抽牌堆和弃牌堆 | Open or close the deck inspector and choose a pile |

未选牌时，用 `Tab` 聚焦棋盘，再按方向键逐格查看地形与敌方威胁。触屏上先点手牌，轻点目标格查看预览，再点同一格确认。With no card selected, tab to the board and use the arrows to inspect tiles and threats. On touchscreens, select a card, tap a tile to preview it, then tap the same tile to commit.

**试一手 / Try a push.** 输入种子 `9`，选择阵纹剑士，进入第一场战斗。按 `2` 选「裂地猛推」，再按 `D` 免费步移到 C2。盾甲蛮兵将从 D2 移到 E2，经过尖刺并撞墙，共损失 13 点生命。按 `Enter` 结算。Choose seed `9`, start as the Vanguard, enter the first room, press `2` to select Tremor Shove, then `D` to step into range at C2. The preview shows the Shield Brute moving from D2 to E2 and losing 13 HP to the hit, spikes and wall. Press `Enter` to play it.

## 玩法 · Field guide

| | 简体中文 | English |
| --- | --- | --- |
| 英雄 / Heroes | 阵纹剑士擅长推撞与格挡。元素织者通过改变地形触发反应。秘术机关师可以架设炮台、推送爆裂核心。 | The Vanguard pushes and blocks, the Elementalist primes terrain for reactions, and the Artificer places turrets and moves explosive cores. |
| 棋盘 / Board | 撞墙基础伤害为 4，单位相撞时双方各受 5 点伤害。冰面或冰缓会让碰撞伤害翻倍。聚焦敌人查看预告，再用位移改变其命中对象。 | Wall impacts deal 4 base damage. A collision between units deals 5 to each. Ice or Chill doubles the impact. Inspect an enemy's intent, then move pieces to change who it hits. |
| 预览 / Preview | 选牌和目标后，引擎复制当前状态并模拟整次出牌，显示血量、格挡、位移、碰撞、反应与击杀。 | The preview resolves the entire play on a copy of the current state. Check health, block, destination, impacts, reactions and lethal hits before committing. |
| 熔炉 / Forge | 基础牌决定目标，素材牌随后结算，两张牌永久合为一张。铭刻可为一张牌添加印记，每张最多两枚不同印记。 | The base card sets the target and resolves first, then the catalyst follows. Fusion replaces both cards with one permanent hybrid. Each card holds up to two distinct sigils. |
| 远征 / Expedition | 在战斗、商店、事件、营地和熔炉间选路。三职业共 120 张基础牌，另有 60 件遗物与 12 种印记。 | Choose a route through battles, shops, events, camps and forges. The card pool spans 120 base cards across hero and neutral sets, with 60 relics and 12 sigils. |
| 挑战 / Challenges | 每日挑战用本地日期决定种子与两项变律，成绩保存在本机。通关第三幕可为该职业解锁下一阶进阶，最高十阶。 | Each local calendar date sets a seed and two daily modifiers. Scores stay in the browser. Clear Act III to unlock the next Ascension for that hero, up to 10. |

游戏会自动保存远征。刷新可恢复进度，也可在标题页选择「继续远征」。要将当前局面带到另一个浏览器，复制远征分享码，并在另一端导入。

Runs save automatically to local browser storage. Refresh to resume, or use **Continue run** on the title screen. To move a position between browsers, export its **RD1** share code and import it on the other device.

## 工程验证 · Verification

| 命令 / Command | 检查内容 / Coverage |
| --- | --- |
| `npm run typecheck` | 全项目严格类型检查，另用纯 ECMAScript 库编译引擎 · Strict project types and a separate DOM-free engine check |
| `npm test` | 机制、存档、融合与确定性，包括 5,000 回合混沌重放 · Mechanics, saves, fusion and deterministic replay across 5,000 chaos turns |
| `npm run build` | 构建可部署的静态站点至 `dist/` · Build the static release in `dist/` |
| `npm run bench:balance` | 每职业 50 局，共 150 局完整 AI 远征 · Run 50 paired seeds per hero and report picks, win rates and throughput |
| `npm run test:e2e` | 构建后启动生产预览，用 Google Chrome 验证桌面与 390px 触屏布局 · Build, serve and test the release in desktop and 390px touch Chrome |

E2E 使用本机 Google Chrome。尚未安装时执行 `npx playwright install chrome`。若需逐局平衡数据，执行 `npm run bench:balance -- --json`。

The E2E suite launches the Google Chrome channel. Install it with `npx playwright install chrome` if needed. Pass `--json` to the balance command for per-run data or `--seeds=10` for a shorter, ten-seed-per-hero sample.

视觉由 SVG 与 CSS 绘制，声音由 Web Audio 实时合成。无界面 TypeScript 引擎在 Node 中也能逐步重放同一种子与行动序列。规则、验收标准与逐阶段实测记录见 [SPEC.md](SPEC.md)、[MILESTONES.md](MILESTONES.md) 和 [PROGRESS.md](PROGRESS.md)。

SVG and CSS draw the game, and Web Audio synthesizes its sound. The headless TypeScript engine can replay the same seed and actions in Node. Read the [game specification](SPEC.md), [milestone criteria](MILESTONES.md) and [verification log](PROGRESS.md) for the rules and measured results.
