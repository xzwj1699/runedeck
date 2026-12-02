# SPEC.md — 《弈界牌阵 / RuneDeck》完整技术与玩法规格书

## 1. Core Vision
**《弈界牌阵 / RuneDeck》** is a high-craft, browser-native tactical deckbuilding roguelike built around three tightly interlocking pillars:
1. **3×5 Tactical Rune Grid (*Into the Breach*)**: Positioning, pushing, pulling, swapping, wall/unit collisions, enemy friendly-fire redirection, and elemental terrain tiles.
2. **Card Fusion Forge & Sigil Crafting (*Inscryption*)**: Fuse any two compatible cards into a brand-new hybrid card carrying combined effects and up to 2 modular Sigils, creating wild turn-based combos.
3. **3-Act Roguelike Progression (*Slay the Spire*)**: 3 distinct Heroes (110+ cards), 60 Relics, 30+ multi-intent enemies & 3 multi-phase Act Bosses, 25+ branching events, Daily Runs, Ascension 1–10, and an automated headless AI player for balance verification.

---

## 2. Tech Stack & Directory Layout
- **Language**: TypeScript (`strict: true`, dual `tsconfig.json` + DOM-free `tsconfig.engine.json`)
- **Build & Test**: Vite + Vitest + Playwright (production E2E)
- **Visuals**: Procedural crisp dark-arcane tactile board + SVG/Canvas procedural card art, animated trajectories, push/impact shake, floating math callouts, zero external images.
- **Audio**: Web Audio API procedural SFX (card draw/snap, steel clash, wall collision thud, elemental shatter, fusion anvil chime) + 3-Act generative ambient BGM (zero external audio files).

```text
runedeck/
├── AGENTS.md
├── SPEC.md
├── MILESTONES.md
├── PROGRESS.md
├── PROMPTS.md
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.engine.json
├── vite.config.ts
├── vitest.config.ts
└── src/
    ├── main.ts
    ├── style.css
    ├── engine/                 # 100% Pure Headless Deterministic Engine (ZERO DOM!)
    │   ├── prng.ts             # Seeded deterministic PRNG
    │   ├── types.ts            # Core IDs, coordinates, enums, immutable/cloneable state
    │   ├── grid.ts             # 3×5 grid, tile elements, collision/push/pull/swap physics
    │   ├── elements.ts         # Elemental tile & status reaction matrix
    │   ├── cards/
    │   │   ├── types.ts        # CardDef, CardInstance, SigilId, TargetRule, EffectStep
    │   │   ├── sigils.ts       # 12 modular Sigils (Echo, Draw, Freeze, Burn, Refund, etc.)
    │   │   ├── fusion.ts       # Deterministic Card Fusion engine & dynamic bilingual naming
    │   │   ├── vanguard.ts     # Hero 1: 阵纹剑士 (35+ cards)
    │   │   ├── elementalist.ts # Hero 2: 元素织者 (35+ cards)
    │   │   ├── artificer.ts    # Hero 3: 秘术机关师 (35+ cards)
    │   │   └── neutral.ts      # Neutral, Curses, Status cards
    │   ├── combat/
    │   │   ├── state.ts        # CombatState, Unit, Construct, Intent, Turn lifecycle
    │   │   ├── resolver.ts     # Card play execution, collision chain, trigger queue
    │   │   ├── preview.ts      # Exact deterministic action preview (clone-and-simulate!)
    │   │   └── enemies/
    │   │       ├── catalog.ts  # 30+ enemies, elites, 3 multi-phase Act Bosses
    │   │       └── intents.ts  # Enemy telegraphed targeting (directional, line, AoE, summon)
    │   ├── relics/
    │   │   └── catalog.ts      # 60 relics with structured hook triggers
    │   ├── run/
    │   │   ├── mapGen.ts       # Seeded 3-Act branching DAG star-map generator
    │   │   ├── events.ts       # 25+ branching narrative/tactical events
    │   │   ├── shop.ts         # Cards, Relics, Sigil Imprint, Card Removal
    │   │   ├── runState.ts     # Full run orchestrator, rewards, Ascension 1–10, Daily Seed
    │   │   └── serialization.ts# JSON versioned save/load + Run Share Code
    │   └── ai/
    │       ├── bot.ts          # Heuristic/beam-search headless AI player for balance QA
    │       └── runner.ts       # Batch simulation harness (win rate, card stats, softlock check)
    ├── audio/
    │   ├── sfx.ts              # Procedural Web Audio card, impact, reaction & fusion SFX
    │   └── bgm.ts              # 3-Act + Boss generative dark-arcane ambient music
    └── ui/
        ├── i18n.ts             # Default zh-CN + live en switch
        ├── cardArt.ts          # Procedural SVG/Canvas geometric rune illustrations per card
        ├── boardView.ts        # 3×5 interactive board, intent arrows, push/damage previews
        ├── handView.ts         # Fanned tactile hand, keyboard shortcuts (1–9), tooltips
        ├── mapView.ts          # Interactive branching Act map
        ├── forgeView.ts        # Card Fusion Forge & Sigil Imprinting interactive workbench
        ├── shopEventView.ts    # Shop, Campfire, Event & Reward modals
        ├── codexView.ts        # Full Almanac (Cards / Relics / Reactions / Enemies) & 20 Achievements
        └── hud.ts              # Hero HP/Block/Energy, Relic bar, Pile viewer, Audio & Lang controls
```

---

## 3. 3×5 Tactical Grid & Collision Physics (`src/engine/grid.ts`)

### 3.1 Board Geometry
- **3 rows (`y = 0..2`) × 5 columns (`x = 0..4`)** = 15 tiles.
- Hero starts on the left flank (`x = 1, y = 1` typically); enemies spawn across the right/center columns (`x = 2..4`).
- Units occupy 1 tile (certain Act Bosses can occupy 1 core tile + summon/anchor satellite constructs).

### 3.2 Movement, Push, Pull & Collision Chain
- **Walk / Dash / Teleport / Swap**: Hero and enemies can reposition on the board.
- **Forced Displacement (`PUSH dir, dist` / `PULL toward, dist`)**:
  - Advances 1 tile at a time in the push direction.
  - **Wall Collision**: If pushed off-board into an edge wall, unit stops at the edge and takes **`+4` Collision Damage** (scales with relics/statuses).
  - **Unit-to-Unit Collision**: If pushed into another occupied tile (enemy, construct, or hero), BOTH units take **`+5` Collision Damage**! If the pusher has `Domino` / heavy force, the impacted unit is also knocked back 1 tile.
  - **Friendly-Fire Redirection**: Enemies telegraph directional attacks (e.g., `冲锋向左` / `直线光束` / `横扫前两格`) anchored to their current tile & facing! Pushing an enemy into another row or behind a fellow monster causes it to **miss the hero or smash its own ally** when its turn executes!

### 3.3 Elemental Tiles & Reaction Matrix (`src/engine/elements.ts`)
Each of the 15 tiles has a persistent terrain type (`NORMAL`, `FIRE`, `FROST`, `SHOCK`, `POISON`, `SPIKE`, `RUNE_AMP`, `CHASM`):
- `FIRE`: Entering or ending turn deals 4 Burn damage and applies `Burn (灼烧)`.
- `FROST`: Entering applies `Chill (冰缓)` (-25% attack damage, +1 move cost).
- `SHOCK`: Conductive copper tile — taking lightning/shock chains `5` damage to ALL units standing on orthogonally connected `SHOCK` tiles!
- `POISON`: Entering/ending turn applies `Poison (中毒)` (deals stacks at turn start, decays by 1).
- `SPIKE`: Entering deals 5 piercing damage immediately.
- `RUNE_AMP`: Standing here gives `+3` Attack Damage & `+3` Block to cards played.
- `CHASM`: Instant lethal pit for non-Boss normal enemies (pushed into Chasm = instant kill + bonus Gold!); Bosses take heavy `20` damage and bounce back onto adjacent solid tile.

### 3.4 Elemental Combo Reactions (Triggers when applying element B onto unit/tile with element A!)
1. **融化 (Melt — `FIRE` + `FROST`)**: Consumes Frost, deals **+100% burst damage** (or +10 bonus) and clears Chill!
2. **超导 (Superconduct — `FROST` + `SHOCK`)**: Shatters armor, strips ALL enemy Block, applies `Vulnerable 2 (易伤)` in a cross `+` area!
3. **爆燃 (Detonate — `FIRE` + `POISON`)**: Converts all `Poison` stacks on target into immediate `2×` AoE fire explosion to target and adjacent tiles!
4. **过载 (Overload — `FIRE` + `SHOCK`)**: Violent blast pushing all adjacent units outward by 1 tile + `6` bonus damage!
5. **冻结碎冰 (Shatter — Push/Collision on `FROST`/Chilled unit)**: Collision damage is **doubled** (`+8` / `+10`)!

---

## 4. Card System, Sigils & Card Fusion Forge (`src/engine/cards/`)

### 4.1 Card Anatomy
Every card instance has:
- `id`, `name` (bilingual), `hero` (`vanguard` | `elementalist` | `artificer` | `neutral`), `rarity` (`starter` | `common` | `uncommon` | `rare` | `fused`)
- `cost` (0–3 Energy, or `X`), `type` (`attack` | `skill` | `power` | `construct` | `status` | `curse`)
- `targeting`: `SELF` | `ANY_ENEMY` | `ANY_TILE` | `EMPTY_TILE` | `ADJACENT` | `ROW` | `DIRECTION` | `NONE`
- `effects: EffectStep[]` (declarative composable steps: `DAMAGE`, `BLOCK`, `MOVE`, `PUSH`, `PULL`, `SWAP`, `SET_TILE`, `APPLY_STATUS`, `DRAW`, `GAIN_ENERGY`, `SUMMON`, `DETONATE_CONSTRUCTS`, etc.)
- `sigils: SigilId[]` (max **2** per card)
- `upgraded: boolean`, `fusedFrom?: [string, string]`

### 4.2 12 Modular Sigils (`src/engine/cards/sigils.ts`)
1. `ECHO` (**回响**): Card plays twice (2nd copy at 60% damage/block, once per turn)
2. `SWIFT` (**迅捷**): Draw 1 card on play
3. `REFUND` (**返能**): Gain +1 Energy if this card triggers a Collision or Elemental Reaction
4. `RETAIN` (**保留**): Stays in hand at end of turn
5. `PIERCE` (**穿甲**): Ignores enemy Block
6. `SPLASH` (**溅射**): Deals 50% damage to orthogonally adjacent enemies
7. `IGNITE` (**炽焰**): Sets target tile to `FIRE` & applies Burn 2
8. `CHILL` (**霜寒**): Sets target tile to `FROST` & applies Chill 1
9. `VOLT` (**感电**): Sets target tile to `SHOCK` & chains 3 lightning
10. `FORCE` (**重推**): Adds `Push 1` away from hero (or +1 push distance)
11. `LEECH` (**汲血**): Heal 3 HP if this card kills a unit
12. `INNATE` (**固有**): Always starts in your opening hand

### 4.3 Card Fusion Forge (`src/engine/cards/fusion.ts`)
Available at **熔炉节点 (Forge)** and **篝火 (Campfire option)**:
- Pick **Card A (Base)** + **Card B (Catalyst)** from your deck (cannot fuse Curses/Statuses or already-fused cards to prevent unbounded exponential explosion).
- Produces a single **Fused Card** (removes both originals, thinning your deck while skyrocketing card density!):
  - **Combined Cost**: `Math.min(3, Math.max(A.cost, B.cost) + (A.cost > 0 && B.cost > 0 ? 1 : 0) - (sameRarityDiscount))` — tuned so 1+1 fuses into a powerhouse `2`-cost or `1`-cost card!
  - **Combined Effects**: Executes A's primary effects followed by B's effects (retaining targeting from A, adapting B's target to A's target/hero cleanly).
  - **Inherited Sigils**: Merges unique sigils up to cap of 2 (if both had none, grants a thematic bonus Sigil!).
  - **Dynamic Bilingual Name**: Procedurally combines poetic prefixes/suffixes (e.g., `裂地猛推` + `余烬斩` → `余烬·裂地猛推` / `Ember Tremor Shove`) with a golden holographic card border!

---

## 5. Three Distinct Heroes (110+ Cards Total)

1. **阵纹剑士 (Vanguard — 36 cards)**
   - Starter Relic: **玄铁护腕**（每场战斗首次触发撞墙/撞怪碰撞时获得 6 点格挡并抽 1 张牌）
   - Themes: High-impact Push/Pull/Swap, Domino chain collisions, Block-to-Damage slam, Counter-stance, Row charge.
2. **元素织者 (Elementalist — 36 cards)**
   - Starter Relic: **三相棱晶**（每回合首次触发元素反应时回复 1 点能量）
   - Themes: Painting `FIRE` / `FROST` / `SHOCK` / `POISON` tiles across the 3×5 grid, triggering Melt/Superconduct/Detonate/Overload chains, shifting enemies across hazards.
3. **秘术机关师 (Artificer — 36 cards)**
   - Starter Relic: **发条核心**（战斗开始时在身前召唤 1 座「微光炮台」，回合结束自动向同行最近敌人发射 4 点伤害）
   - Themes: Summoning destructible/pushable Board Constructs (**符文炮台**、**寒霜信标**、**导电线圈**、**爆裂核心**、**反射护盾柱**), overcharging constructs, pushing constructs into enemies like bombs!

Plus **12+ Neutral / Status / Curse cards** (`灼伤`, `冰缚`, `虚弱符`, `战术闪步`, `秘术共振`, etc.).

---

## 6. Deterministic Action Preview (Killer UX Feature!)
Whenever a player hovers or keyboard-selects a card and focuses a valid target tile (`src/engine/combat/preview.ts`):
- Clone the lightweight `CombatState` and execute `playCard()` headlessly in < 0.2ms!
- Diff before/after states to render **100% accurate live previews** directly on the 3×5 board:
  - Exact HP loss per unit (`-14` / `💀 斩杀!`)
  - Dashed displacement arrows showing exact Push/Pull path + collision impact icons (`💥 撞墙 +4` / `💥 相撞 +5`)
  - Elemental reaction badges (`🔥 融化 2×!` / `⚡ 超导破甲!`)
  - Updated Hero Block / Energy / Tile transitions!
- Players NEVER have to do mental algebra or guess how a push chain will resolve!

---

## 7. Progression, Relics, Bosses & Meta
- **3-Act Branching Star Map**: 12–14 rows per Act, 3–4 interconnected lanes, node types: `Battle`, `Elite`, `Event`, `Shop`, `Campfire (Rest / Upgrade / Fuse)`, `Forge (Guaranteed Fusion + Sigil)`, `Treasure`, `Act Boss`.
- **60 Relics**: Common / Uncommon / Rare / Boss / Shop tiers hooking cleanly into combat events (`onCombatStart`, `onTurnStart`, `onCardPlay`, `onCollision`, `onReaction`, `onKill`, `onConstructSummon`, `onTurnEnd`).
- **30+ Enemies + 3 Multi-Phase Act Bosses**:
  - **Act 1 Boss — 巨岩守卫 (Monolith Warden)**: Drops falling rock pillars onto tiles, telegraphs 3-tile row slam (pushing it or hiding behind its own pillar saves you!).
  - **Act 2 Boss — 双生熔炉核心 (Twin Crucible)**: Alternates Fire & Frost halves, floods rows with opposing elements — trigger Melt/Overload on it before it detonates the board!
  - **Act 3 Boss — 星穹织弈者 (Astral Grandmaster)**: Shifts board runes, summons mirroring sigil constructs, and adapts across 2 distinct phases with dramatic visual/audio shift!
- **Daily Challenge (每日挑战)**: Date-seeded run with 2 fun daily modifiers (e.g., `全图导电` / `开局送融合炉` / `双倍碰撞伤`) + local leaderboard.
- **Ascension 1–10**: Unlockable escalating difficulty ladder.
- **20 Achievements & Full Interactive Codex**: Cards, Relics, Elemental Reactions, Enemies, and Run History.

## 8. 战术射程与步移（M11）

卡牌的 `targeting` 指定目标种类，`range` 决定英雄从当前位置能够选中哪些格子。即使是 `ANY_ENEMY` 也必须通过射程校验。贴身牌只能选正交相邻目标，中距牌可选距离 1–2 的目标。同行直射会被双方之间的第一个单位挡住，同行贯穿可连击整行。远程牌射程为曼哈顿距离 2–4，抛射能越过单位。周围牌作用于英雄或以其为中心的十字。全场射程只用于少数高费稀有牌。

英雄每回合获得 1 次步移，进入正交相邻空格并触发地形；冰缓时额外消耗 1 能量。移动牌可跨格、换位或增加本回合步数。英雄在敌人右侧时，贴身和中距攻击在格挡结算前乘以 1.3 并向下取整。步移预览沿用实战结算，同时在副本上执行敌方回合来比较移动前后的威胁。绿色表示可步移，青色标出迈步后能新命中敌人的落点。

## 9. 熔炉与收藏（M12）

主牌决定出牌射程与先手，副牌用自己的射程寻找合法目标。两张素材满足配方时，成品获得一条金色共鸣。熔炉可试换顺序和精炼方向，确认前不消耗材料。减费调谐使费用减少 1；强化数值使首个可强化的攻击、防御或机关数值增加 2，没有该类数值的牌改得 2 格挡。双生只结算一组放大后的效果，所有回响共用每回合的触发上限。

第二、三幕的远古熔炉每局可把一张已有的永久融合牌升华。传奇牌有三个不同印记槽，并采用该配方的传奇效果。六件额外遗物进入原有奖励和商店池；随身坩埚只在本战首次达成配方时产生零费临时牌，打出后消散。共鸣谱记录已获得的配方，名人堂保存合成过的传奇牌实例，跨局保留。

## 10. 战术牌手与难度标定（M13）

AI 对比原地出牌、可行步移后的出牌，以及随后真实结算的敌方阶段。熔炉评估主副牌顺序、共鸣与精炼，第二幕起会考虑升华。平衡基准在三职业之间配对种子，默认 A0 各 50 局，A5 和 A10 各取同一序列前 10 个。出牌、房间、战斗或整局触及护栏都会使基准失败。

第二、三幕中段的巡逻线可选普通战或精英战。各幕首领携一名侧翼精英入场，后两幕另一侧还有一名普通护卫。巨岩守卫和星穹织弈者的荆刺在第一阶段反击 5 点，第二阶段反击 8 点，可用格挡吸收。首领信息显示本阶段数值，选牌预览同时列出英雄与敌方的生命变化。

## 11. 三大首领的棋盘规则（M14）

巨岩守卫的完整岩壳抵消四成普通直伤。玩家把守卫与其石柱相撞，碎甲造成 14 点穿透伤害、施加两层易伤，并中断当回合重击。岩壳在碰撞当回合和下一回合失效。半血后的地震在边缘形成尖刺与裂隙；最后一根石柱毁于地震时会重新立柱。

双生熔炉每回合交替赤阳和玄阴，免疫同极元素、受异极或融化伤害提高五成。将反极炉核撞向首领或在首领格触发克制反应会清空蓄能与全场格挡，造成 22 点穿透伤害。连续三次回合末蓄能会引发 18 点全场冲击。

两枚存活的星镜在同行或同列时对中间格造成 16 点激光伤害，织弈者也会被击中。玩家每打出第五张牌触发一次回应，首领获得 6 格挡并改写脚下地纹。第二阶段结束回合时占据任一天元格可获得下一回合 1 能量和主动伤害 +4；空置时首领恢复 6 生命并积累力量。

## 12. 双首领池与星穹秘钥（M15）

前三幕各有两位关底首领，遭遇生成器用远征的确定性随机数抽取。重载战斗沿用已保存的首领和棋盘。第一幕的铁链典狱长以钩锁、陷阱和锁行为主，第二幕雷霆织机的铜网可用冰火断路，第三幕时砂吞噬者的定时碎片与时砂裂隙可用传奇牌或推位反制。

红钥是精英战胜后的额外可选奖励。蓝钥以宝箱遗物换取并保留金币。金钥占用一次营地服务。三钥分开保存、每种限取一次。第三幕胜利奖励可正常收下；集齐三钥的玩家还可选择开启「弈界本源」。第四幕有一场独立的裂隙主宰战，胜利写入真结局、专属徽章和远征历史。

## 13. 首领战反馈与胜率口径（M16）

六位常规首领的开场护印在第一回合限制生命最低为最大值的一半，向下取整，最低为 1。格挡、抗性和穿透先结算，再限制本次实际损失。次回合起可正常击败。裂隙主宰使用独立的两道血线，并在占锚点后的下一轮进入冷却。预览与实战记录各自被护印吸收的伤害。

首领入场及常驻徽章给出本战反制方式。星镜连线、天元格、反极炉核和蓄能槽从实时棋盘读取。破防反馈包括本地合成的声音和可减弱的动态效果。平衡基准分别记录玩家是否赢下包含护卫的遭遇、首领单位死亡所在的回合、实际执行的反制事件。隐藏远征独立统计三钥起跑局数、抵达终局局数与胜场。

## 14. 时序影刃与残影（M17）

时序影刃的折光沙漏在每回合首次主动移动时于起点留下残影。残影不占格，同格重置，最多保留两处。回溯可消耗空格上的残影并触发落脚地形。下一张直接攻击从每枚残影的位置另算首段的射程、阻挡和背刺；未命中的残影也会耗尽。复刻不重复打出卡牌或触发印记。棋盘、行动预览和战斗日志公开各残影的起点与结果。

## 15. 大师残局与无尽星塔（M18）

主界面的残局入口列出二十道固定棋盘。每题只给一个回合，可自由选题、重试；每张手牌、步移、地形、造物和伤害都按远征规则结算。存档只保存题号和已接受的行动；重载从初始棋盘逐步还原，手册按题记录获胜的最少行动数。

普通或真结局胜利后可携带当前卡组、传奇牌和遗物进入无尽星塔。每三幕进入下一轮，在原进阶难度上，敌方生命加成逐轮增加 30 个百分点、力量加成逐轮增加 2 点。星图可以退塔，当前房间继续自动存档；手册单独记录塔高，远征结局和每日榜保留原成绩。

## 16. 演出与战局回放（M19）

四幕分别在棋盘绘制动态场景。职业纹章由同一张牌的身份、机制和职业生成，伤害数值与落点仍由引擎决定。浏览器按系统偏好或个人设置减弱动态、分别控制配乐与音效。

回放保存版本、所在幕、起始棋盘、合法行动和逐步校验值。读入 RR1 时从起点重新执行，校验最后一帧；远征与残局各自保存录制草稿。播放器可前进、后退、回到开局与按 1、2、4 倍速播放。本机保留最近一战及最多四场较早战斗，优先保留首领、战术连击与残局。观看与分享不会修改进行中的远征或成绩。

## 17. 棋盘读数、回合回溯与连击（M20）

单位旁显示当前生命、格挡，以及灼烧、冰缓、中毒、易伤的层数。选牌后，棋盘依据引擎实算结果绘制生命与格挡的变化段，标出将被击倒的单位。键盘聚焦和触屏选牌可查看与该牌有关的规则。

每战有一次回溯机会。按 R 或使用回溯按钮可返回本回合开始时的局面，包括开场触发与抽牌后的随机数状态。回溯消耗整场额度，并立刻写入存档。旧战中存档若缺少回合起点，自下一次完整开局起提供回溯。

碰撞、背刺、元素反应、融合共鸣、残影复刻命中和首领破防分别计入本回合连击。音阶跟随已结算的连击数上升，减弱动态时保留静态读数，每次操作只奏最后一个和弦。

## 18. 战术符石腰带（M21）

普通腰带有三个槽位，宽纹腰带增加至五个。每枚符石使用一次，战斗中无需能量。开战携带背包里已有的符石，战末带走剩余符石。战利品内的符石可以单独领取；腰带满时可先弃置一枚再拾取或购买。

点选符石或按 C 浏览腰带，用方向键选槽与目标，Enter 确认；F1 至 F3 直接瞄准对应槽位。预览、实战、回溯、回放均调用同一套符石规则。锻造石的升级仅影响本战，回响石作用于下一次出牌，元素与位移照常受场上地形及首领机制影响。

## 19. 自定义远征、残局工坊与微教程（M22）

自定义远征任选英雄和种子，十五项变律可以同时生效。RC1 记录可重开的初始配置，RD1 保存当前进度。自定义与标准远征分槽续玩，标准进阶、每日成绩和大师残局纪录独立。扩手变律的第十、十一张手牌使用 0 和减号选牌。

工坊在十五格棋盘编辑地形、单位、意图、手牌与起始能量。在独立 Worker 上按动作层数调用真实引擎搜索，显示首回合获胜的最少行动数。无解与搜索达到预算分别显示；编辑任何会改变棋局的字段后需重新验证。RP1 只携带题面，导入者独立验题后试玩。

首次提示可跳过，标题页始终保留实战教程入口。三步依次练习走进射程、推敌过刺撞墙，以及熔炉主副互换和冰火融化。

## 20. 战斗结语与房间收尾（M24）

敌方回合一次性按引擎顺序结算并保存。界面依次展示每名敌人行动时的真实棋盘、射线、误伤及首领事件，每拍 250 毫秒。玩家可按 Enter、Space 或点击跳过；减少动态时直接展示结果。棋盘下方分别显示行动预览、接敌落点与敌方意图。

致命一击保留原棋盘播放终击。约 650 毫秒后，浮层显示回合数、最高单回合连击与实际触发的破防或元素反应。继续按钮进入本次战斗对应的战利品、战败结算或练习进度。确认前刷新仍能看到终局，确认后刷新恢复已结算的进度。

熔炉的两种顺序各自使用实际成品的效果序列、印记与共鸣解释战术。营地或熔炉的最后一个可用服务结束后，星图展示实际合成、强化、治疗或取钥结果，并可打开牌组。远古熔炉保留尚可执行的铭刻与传奇升华。

## 21. 桌面单屏战斗与页面定位（M25）

宽度达到 900px 时，牌桌按当前窗口高度分配空间。46px 顶栏下方并排展示战斗名、回合和符石。棋盘占用剩余空间，手牌与回合操作靠底，英雄、敌方意图、首领法则和完整卡牌说明均可用键盘阅读。桌面预览预留 112px，390px 触屏预留 124px。

奖励和服务房间将选择与操作并列。熔炉将材料、两种顺序的比较及成品分为三栏，长词条可局部滚动。进入新页面、节点或重新开战会置顶。星图使用独立滚动区域，下一层有多条分支时居中其中一个可选节点，并保留同层其他选择。手动看图后打开牌组或切换语言会保留位置。减少动态时立即定位。

## 22. 终局存档与房间服务（M26）

标准与自定义远征使用独立活动槽。标题页只为进行中的远征提供续玩，显示职业、幕数和当前生命。覆盖进行中的槽前以游戏内对话框显示旧档摘要。结算期间刷新仍可查看战绩或选择攀塔。返回标题清理对应终局槽，永久记录保留。同种子重试恢复起始配置，同职业新种子保留进阶或自定义变律。每日挑战使用新种子时进入普通远征。

选牌或跳过时自动将掉落符石收入空槽。腰带已满可先弃置，或在离开时留下掉落。满血时禁用营地休息。升级、铭刻和移除都在下拉框下展示实际选牌、费用、射程、正文与印记，升级和铭刻同时显示预计变化。宝箱、奇遇和战利品通过回图横幅报告已结算的变化。

## 23. 族系立绘与战术图鉴（M27）

棋盘、敌情栏与图鉴按同一敌人模板绘制，精英词缀可通过指针或键盘读取。手牌、初始核心牌与收藏共用卡面绘制，以图形区别战术动作和稀有度。职业档案从本地战史与进阶解锁记录读取。图鉴用双语关键词检索，按类别与收藏进度筛选。

## 24. 星图与远征状态（M28）

首领预告与进房共用确定性的本幕首领解析；查看地图不消耗随机数。上游和下游沿实际有向边分别遍历，可前往的节点才允许进房。遗物栏的计数来自当前战斗日志与充能状态，回溯和读档随棋盘同步。满腰带只阻止需要空槽的奇遇选项，弃置后原地重算。

## 25. 熔炉共鸣、步移衔接与最终构筑（M29）

熔炉按实际融合资格扫描有序主副牌，保留因次序、升级、印记而异的结果，相同版本的重复材料合并展示。选择雷达中的配方只填入材料，确认锻造才消耗两张牌。

青格代表迈出一步后新增可命中的敌人。确认步移会结算落点，并保留当前手牌。唯一推荐瞄点自动对准，多目标等待选择。所有合法施法格继续可选。下一次实际行动前可以撤步，恢复此前位置、资源、随机流与日志。存档、回放、教程和残局共用这组行动。

远征结算展示最多三张永久融合核心，传奇优先，另附遗物和可展开的完整最终牌组。战报使用当前语言，提供剪贴板复制及可选择的纯文本。

## 26. 按需载入、声景与键盘速查（M30）

首次打开图鉴、工坊、残局或回放时下载所需功能。冷启动标题页、刷新至已保存的战斗或练习场景分别恢复相应界面。较早的下载即使晚到，也应尊重玩家在等待时做出的导航选择。

Web Audio 在玩家首次交互后启用。熔炉配对、实际锻造和战斗日志驱动共鸣提示，传奇升华、符石、遗物、青格步移及撤回各有声音。播放使用已有的效果声部预算和静音设置。

`H` 或 `?` 打开双语速查，`L` 切换语言。战斗中 `Z` 撤回最近的青格步移，`R` 使用该战唯一一次整回合回溯。未选牌时方向键可步移，选牌后用 Tab、Shift+Tab 或方向键切换目标；WASD 仍可带牌走位。
