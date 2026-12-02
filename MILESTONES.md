# MILESTONES.md — 《弈界牌阵 / RuneDeck》执行路线图（M1 → M30）

Execute milestones strictly in order. Every milestone must keep the browser app playable, pass all checks (`npm run typecheck && npm test && npm run build`), update `PROGRESS.md`, and land as a clean independent git commit on `main`.

---

## Milestone 1 — 确定性引擎骨架、3×5 棋盘碰撞物理与中文纯键盘可玩战斗
**Goal**: A rock-solid headless combat engine + tactile 3×5 board where you can already play cards with keyboard (`1–9`, arrows, `Enter`, `E`) or mouse/trackpad, push enemies into walls/each other, and win/lose a battle.

### Deliverables
- `src/engine/types.ts`, `src/engine/grid.ts`, `src/engine/combat/state.ts`, `src/engine/combat/resolver.ts`.
- 3×5 grid movement, Push/Pull/Swap, Wall Collision (`+4`), Unit-to-Unit Collision (`+5`), Domino knockback, and enemy directional intent friendly-fire redirection!
- Starter card set (12 Vanguard cards: Strike, Guard, Shove, Dash, Slam, Pull, Sweep, etc.) + 3 starter enemies (Goblin Raider, Shield Brute, Row Archer).
- Dark-arcane Chinese-first UI (`中 / EN` toggle from day 1), 3×5 interactive board, enemy intent badges, hand fan, draw/discard pile counts, and full keyboard controls (`1–9`, arrows, `Enter`/`Space`, `E`, `Esc`).

### Acceptance Tests (Vitest)
- Determinism test: identical seed + action sequence produces identical `CombatState` across runs.
- Collision tests: wall slam deals `+4`; enemy-into-enemy deals `+5` to both; pushing a directional attacker into another row misses hero or hits its own ally!
- Deck cycle test: draw pile reshuffles discard deterministically; hand size cap & Energy spending enforced.

---

## Milestone 2 — 元素地形反应矩阵 + 100% 精确实时行动预览（Killer UX）
**Goal**: Add all 8 tile types, all 5 elemental reactions, and clone-and-simulate live action previews on hover/keyboard focus.

### Deliverables
- `src/engine/elements.ts`: All 8 tile types (`NORMAL`, `FIRE`, `FROST`, `SHOCK`, `POISON`, `SPIKE`, `RUNE_AMP`, `CHASM`) and all 5 combo reactions (`Melt 融化`, `Superconduct 超导`, `Detonate 爆燃`, `Overload 过载`, `Shatter 碎冰`).
- `src/engine/combat/preview.ts`: Pure headless `previewCardPlay(state, handIndex, target)` cloning `CombatState` and returning exact HP deltas, lethal flags, push paths, collision markers, reaction tags, and Hero block/energy deltas.
- Board UI renders dashed push trajectories, `💥 撞墙 +4` / `💀 斩杀` / `🔥 融化 2×` callouts live BEFORE clicking/confirming!

### Acceptance Tests (Vitest)
- Every elemental tile & every one of the 5 elemental reactions verified with dedicated unit tests (including Chasm instant kill for normal enemy vs bounce-back for Boss, and conductive `SHOCK` chain across connected tiles).
- Preview accuracy test: `previewCardPlay()` predicted HP, positions, and reactions match actual `playCard()` execution 100% across 30 randomized multi-reaction board states without mutating the live state!

---

## Milestone 3 — 卡牌融合炉、12 种符文印记与阵纹剑士全套 36 张牌
**Goal**: Deliver the signature Card Fusion & Sigil crafting system plus the complete Vanguard hero deck.

### Deliverables
- `src/engine/cards/sigils.ts`: All 12 modular Sigils (`ECHO`, `SWIFT`, `REFUND`, `RETAIN`, `PIERCE`, `SPLASH`, `IGNITE`, `CHILL`, `VOLT`, `FORCE`, `LEECH`, `INNATE`).
- `src/engine/cards/fusion.ts`: Deterministic Card Fusion rules, balanced cost calculation, sigil inheritance, and poetic bilingual hybrid card naming.
- `src/engine/cards/vanguard.ts` & `neutral.ts`: Complete **36 Vanguard cards** + 12 Neutral/Status/Curse cards.
- `src/ui/forgeView.ts`: Interactive Card Fusion & Sigil Imprint workbench showing real-time fused card preview before confirming!

### Acceptance Tests (Vitest)
- Unit tests for all 12 Sigils (including `ECHO` once-per-turn guard preventing infinite loops, `REFUND` triggering on collision/reaction, `INNATE` opening hand guarantee).
- Fusion matrix test: fusing 40+ valid card pairs produces valid playable cards, rejects Status/Curse/already-fused cards, preserves determinism, and executes cleanly in combat.

---

## Milestone 4 — 三幕分支星图、60 种遗物、商店/奇遇事件与自动存档
**Goal**: Transform standalone battles into a complete 3-Act roguelike journey with persistent auto-save.

### Deliverables
- `src/engine/run/mapGen.ts`: Seeded 3-Act branching DAG star-map (12 rows × 4 columns per Act, guaranteed connected paths, balanced spacing for Elites/Shops/Campfires/Forges/Events/Boss).
- `src/engine/relics/catalog.ts`: **60 distinct Relics** across Common, Uncommon, Rare, Boss, and Shop pools with typed event hooks.
- `src/engine/run/events.ts`: **25+ branching Chinese/English events** with meaningful risk/reward choices (hp, gold, card fusion, curses, relics, sigil imprints).
- `src/engine/run/shop.ts` & `runState.ts`: Card rewards, Gold economy, Shop (cards, relics, sigil service, card removal), Campfire (Rest / Upgrade / Fuse), and `serialization.ts` (`localStorage` auto-save + `RD1:` Run Share Code).
- `src/ui/mapView.ts` & `shopEventView.ts`: Interactive star-map, relic tooltip bar, deck/pile inspector, and "Continue Saved Run" support.

### Acceptance Tests (Vitest)
- Multi-seed map generation test (50 seeds × 3 Acts): zero dead-ends, every node reachable from start and reaches Boss, valid node distribution.
- Relic hook tests covering all 60 relics' trigger behavior.
- Save/load round-trip test verifying full run + mid-combat serialization restores bit-for-bit identical state.

---

## Milestone 5 — 30+ 多意图怪物、精英词缀与三大关底多阶段 Boss
**Goal**: Fill all 3 Acts with memorable tactical encounters that exploit the 3×5 grid.

### Deliverables
- `src/engine/combat/enemies/catalog.ts` & `intents.ts`:
  - **30+ unique enemies** across Act 1 (碎石回廊), Act 2 (元素熔炉), Act 3 (星穹圣殿) — including pushers, chargers, line-snipers, tile painters, buffers, summoners, and shielding units.
  - **Elite encounters** (3 per Act) with tactical affixes & relic rewards.
  - **3 Multi-Phase Act Bosses**: 巨岩守卫 (Monolith Warden), 双生熔炉核心 (Twin Crucible), 星穹织弈者 (Astral Grandmaster).
- Clear telegraphed intent arrows & hover explanations on the 3×5 board for every enemy action.

### Acceptance Tests (Vitest)
- Encounter tests across all 30+ enemies and all 3 Bosses verifying intents execute accurately, friendly-fire redirection works, and Boss phase transitions trigger deterministically without softlocks.

---

## Milestone 6 — 第二职业「元素织者」与第三职业「秘术机关师」（总计 110+ 张牌）
**Goal**: Triple replayability with two wildly different playstyles: Elemental Terrain Weaving and Board Construct Summoning.

### Deliverables
- `src/engine/cards/elementalist.ts`: **36 Elementalist cards** + Starter Relic「三相棱晶」focused on painting elemental grids and chaining Melt/Superconduct/Detonate/Overload.
- `src/engine/cards/artificer.ts`: **36 Artificer cards** + Starter Relic「发条核心」+ full **Board Construct** system (符文炮台, 寒霜信标, 导电线圈, 爆裂核心, 反射护盾柱 — constructs occupy tiles, can be pushed/swapped/overcharged/detonated!).
- Hero Selection screen with bilingual lore, starter deck preview, and starter relic showcase.

### Acceptance Tests (Vitest)
- Construct physics tests: turrets fire down their row, explosive cores detonate when pushed into enemies, shield pillars block line attacks, and constructs interact with Shock/Fire tiles.
- Full catalog integrity test: all 110+ cards have valid bilingual names/descriptions, valid targeting, and executable effect steps with zero crashes.

---

## Milestone 7 — 视觉演出升级、程序化卡牌纹章与 Web Audio 音效/配乐
**Goal**: Elevate presentation to tactile, cozy-arcane indie release polish (zero external images or audio files!).

### Deliverables
- `src/ui/cardArt.ts`: Procedural crisp SVG/Canvas geometric rune art unique to card types, heroes, elements, and holographic fused cards.
- Juicy board animations: card launch arc, smooth unit slide/bounce on push, wall collision screen-shake + impact sparks, elemental reaction bursts, floating damage/block numbers, Boss phase transition flourish (all respecting `prefers-reduced-motion` + toggle).
- `src/audio/sfx.ts` & `src/audio/bgm.ts`: Web Audio procedural SFX (card draw, hover tick, play snap, clash, collision thud, melt/shock/detonate, forge hammer chime, victory fanfare) + 3-Act + Boss generative ambient synth BGM with independent Music/SFX volume sliders and mute toggles.

### Acceptance Tests (Vitest)
- Audio lifecycle & voice-capping tests; procedural card art deterministic SVG generation tests; animation reduced-motion compliance tests.

---

## Milestone 8 — 每日挑战、进阶难度（Ascension 1–10）、全图鉴与 20 项成就
**Goal**: Add long-term mastery hooks and encyclopedic discoverability.

### Deliverables
- **Daily Challenge (每日挑战)**: Local calendar date seed (`YYYYMMDD`) + 2 deterministic daily mutators (from 8 fun mutators like 全图导电 / 双倍碰撞 / 开局融合炉 / 能量澎湃) + local daily best leaderboard.
- **Ascension 1–10 (进阶 1–10)**: Escalating modifiers unlocked per hero upon Act 3 victory.
- **Interactive Codex (全图鉴)**: Searchable bilingual encyclopedia of all 110+ Cards, 60 Relics, 12 Sigils, 5 Elemental Reactions, and 30+ Enemies (tracking discovered status locally).
- **20 Achievements (成就墙)** with non-blocking unlock toasts + Run History ledger.

### Acceptance Tests (Vitest)
- Daily seed & mutator determinism tests, Ascension 1–10 modifier verification tests, achievement trigger & persistence tests, codex search tests.

---

## Milestone 9 — 蒙特卡洛 AI 牌手自动平衡压测与边界大审计
**Goal**: Let an autonomous headless AI player run hundreds of complete 3-Act runs across all 3 heroes to audit balance, detect broken combos/softlocks, and tune numbers!

### Deliverables
- `src/engine/ai/bot.ts` & `src/engine/ai/runner.ts` + `npm run bench:balance` script:
  - Smart lookahead AI using `previewCardPlay()` to play cards, push enemies into hazards/walls, fuse cards at forges, buy relics, and climb all 3 Acts.
  - Batch runner executing **150+ full seeded runs** (50 per hero across diverse seeds) outputting: win rates per hero, average Act reached, most/least picked cards, dead-card audit, infinite-loop guard verification, and engine turns/second throughput.
- Tune any grossly overpowered or underperforming cards/enemies uncovered by the AI report, and log the before/after balance metrics in `PROGRESS.md`.

### Acceptance Tests (Vitest)
- Headless AI smoke test proving all 3 heroes can legitimately beat Act 3 Boss using normal legal game actions on deterministic seeds.
- 5,000-turn combat chaos fuzz test asserting zero NaN, zero OOB grid indices, zero infinite trigger loops, and 100% deterministic replay.

---

## Milestone 10 — 全量生产版 Chrome Playwright E2E 回归与双语 README
**Goal**: Ship a rock-solid, zero-error production release verified end-to-end in real Chrome.

### Deliverables
- Comprehensive `npm run test:e2e` Playwright suite against `vite build` + `vite preview`:
  - Pure-keyboard combat flow (`1–9` select card, arrows choose target, verify live preview tooltip matches actual resolved HP/position, `Enter` play, `E` end turn).
  - Card Fusion Forge flow (fuse 2 cards → verify fused card appears in deck and plays in next battle).
  - Full 3-hero selection, Shop purchase, Event choice, Map navigation, Auto-save reload recovery, Daily Challenge, Codex, Audio mute/volume, live `中 / EN` toggle, and desktop + 390px mobile responsive layout with zero console/page errors.
- Sleek bilingual `README.md` with quick-start, controls cheat sheet, mechanics overview, and verification commands.

## Milestone 11 — 射程与战术步移

120 张牌分别标注贴身、中距、同行、远程、周围或全场射程。直射受占位阻挡，贯穿与抛射各有明确形状。英雄位于敌人右侧时，贴身和中距攻击获得 30% 背刺伤害。每回合提供一次正交相邻步移，冰缓时消耗 1 能量。WASD、棋盘点选和触屏操作共享同一套合法性与预览。棋盘提示地形、敌方预告、射程外敌人以及迈一步即可命中的落点。

验收覆盖全部牌的射程、同行遮挡、背刺、步移消耗、旧档恢复与预览实战一致性。

## Milestone 12 — 融合共鸣与传奇升华

14 种配方提供独立可执行的共鸣。熔炉可互换主副牌，预览射程、先手、印记和共鸣，并选择减费或强化。第二、三幕远古熔炉允许每局一次传奇升华，获得第三个印记槽并强化共鸣。新增六件融合／射程遗物，由本地图鉴记录共鸣谱与传奇收藏。

验收覆盖 14 种共鸣的触发、主副互换、两种精炼、传奇次数／印记上限、六件遗物及收藏持久化。

## Milestone 13 — 战术 AI、难度调优与生产回归

AI 能步移接敌、绕后、寻找共鸣及升华机会。用 150 局 A0 和高阶固定种子对照调优，以原有 16 张冷门牌的实际使用和胜率记录结果。5,000 回合压力测试加入步移、背刺、14 种共鸣和传奇；生产版 Chrome 在桌面与 390px 触屏视口实测走位接敌、互换共鸣、升华与图鉴。同步更新双语 README。


## Milestone 14 — 三幕首领的棋盘破局

巨岩守卫的岩壳抵消 40% 普通直伤，撞柱可碎甲、打断并施加易伤。双生熔炉的冰火极性和三格蓄能可用克制反应或撞核破解。星穹织弈者的双镜激光可切断或反伤，每五张牌落子回应，二阶段争夺天元。验证真实动作、预览、重放及读档。

## Milestone 15 — 双首领池与隐藏第四幕

前三幕各扩为两位种子随机首领，加入铁链典狱长、雷霆织机与时砂吞噬者。三种房间分别提供红蓝金钥匙，集齐后可进入第四幕与裂隙主宰交锋，获胜解锁真结局。

## Milestone 16 — 首领演出、战术 AI 与生产验收

登场卡、常驻法则、激光、极性与天元格提供键盘和触屏提示，破防以程序化特效及 Web Audio 播放。以七位首领专项回归、三档固定种子平衡指标、桌面与 390px 的生产 Chrome E2E 验收。

## Milestone 17 — 时序影刃

第四职业提供 36 张专属牌和折光沙漏。移动留下的时间残影可复刻攻击或作为回溯落点。验证融合、传奇、伤害预览、AI、键盘操作与存档兼容。

## Milestone 18 — 大师残局与无尽星塔

20 道独立残局从教学递进至单回合组合斩杀，每道由无头引擎证明有合法解。普通或真结局胜利后可选择继续攀塔，每三幕升阶，携带原有传奇牌和遗物。两种模式均支持续玩与本地图鉴统计。

## Milestone 19 — 四幕演出与战局回放

四幕分别绘制动态氛围，四职业使用专属卡面纹章，加强碰撞与元素反馈。高光战斗按确定性输入回放，支持分享码、单步与倍速。验收含四职业 200 局 A0、双视口生产 Chrome E2E 及双语 README。

## Milestone 20 — 牌桌可读性与连击

格内预告生命、护盾、斩杀与四色状态，选牌展示关键词。每场一次确定性回合重置，存档与回放均保留使用记录。真实战术事件驱动连击数与递升和弦。

## Milestone 21 — 战术符石腰带

20 种可消耗符石及五件主题遗物进入战斗、掉落、商店、事件、手册与 RD1。预览、键盘控制和 AI 共用合法目标及结算。

## Milestone 22 — 自定义远征与残局工坊

15 种可组合变律、独立分享与榜单隔离；可视化造题、首回合 BFS 验证、RP1 导入导出；首次可跳过、可重温的三步互动教程。

## Milestone 23 — 发布回归

四职业 400 局含符石基准、5,000 回合含重置与符石的确定性重放、生产 Chrome 双视口全流程，更新双语玩法指南。

## Milestone 24 — 战斗终结、敌方行动与房间收尾

终局保留棋盘播放最后一击，存档支持刷新与单次领奖。按真实引擎顺序逐怪展示行动，可跳过并遵循减少动态设置。熔炉标出互换前后的实际差异，成品正文显示最终数值。营地和熔炉用尽服务后返回星图并显示操作结果。验收覆盖键盘和 390px 触屏、终局恢复、回合跳过，以及三行战斗提示完整显示且选牌零抖动。

## Milestone 25 — MacBook 单屏牌桌与星图定位

桌面宽度达到 900px 时，战斗以 100dvh 分配顶栏、状态带、棋盘、手牌和底部操作。1280×720 和 1440×820 两个窗口分别检查普通战、精英战、首领与残局的完整可见性、三行战术读数与选牌零抖动。奖励和房间的主要操作在同屏内可用。进入新页面或战斗从顶部开始，返回星图时自动居中下一层。390px 触屏继续使用纵向布局。

## Milestone 26 — 终局存档、快速重开与房间操作预览

按远征类型独立判断续玩、覆盖和清档，结算列出战绩并支持两种重开。战利品自动收下有槽位的符石，满血禁休。营地升级和商店铭刻、移除提供选牌预览，奇遇与宝箱回图展示实际所得。验收覆盖三种桌面窗口与 390px 触屏。

## Milestone 27 — 敌人立绘、战术纹章与职业图鉴

常规敌人与精英使用族系造型，棋格上可读精英词缀。卡图按战术动作与稀有度分层。选角展示职业定位、历史胜场、已解锁进阶及初始核心牌。图鉴以双语程序化图示、搜索与筛选展示收藏。

## Milestone 28 — 星图路线、首领预告与常驻遗物栏

按远征种子、幕和星塔周目固定守关首领，从第一层可见破防法则。星图标明所查节点全部上游与下游，八类房间附单行图例。遗物徽章展示实际触发计数。符石奇遇在满腰带时提供弃置入口，腾位后可以直接选择原奖励。

## Milestone 29 — 共鸣雷达、一步出牌与终局构筑

熔炉展示当前牌组可锻造的有序共鸣配方，并可一键填入素材。青格支持直接步移后保留手牌、自动对准唯一目标与撤步。胜败结算展示融合核心、传奇、遗物与完整牌组，并能复制双语战报。验收覆盖四种 Chrome 视口、400 局 AI 远征、5,000 回合确定性复算及旧存档和回放兼容。

## Milestone 30 — 按需载入、操作声景与键盘速查

图鉴与成就、残局与工坊、回放架与播放器按需加载。生产入口小于 400 kB，默认 Vite 构建不触发分块体积告警。共鸣、传奇、接敌步移、撤步、符石、遗物及陨落分别使用程序化音效，遵循两条独立静音通道与复音预算。设置和帮助快捷键提供双语操作卡，页签使用内联 SVG 站标和离线游玩说明。四视口验证实际资源请求、焦点、快捷键与牌桌布局，另验收 400 局 AI 和 5,000 回合确定性复算。
