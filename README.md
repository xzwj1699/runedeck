# 弈界牌阵 · RuneDeck

在一块三行五列的棋盘上，落点和伤害一样重要。选一名英雄，带十张牌出发，沿三幕分岔地图挑战六位首领中的三位。集齐三钥还能打开隐藏第四幕。试着把敌人推上尖刺，再看它会不会撞墙。出牌前就能知道答案。

RuneDeck is a browser-based tactical deckbuilder. Lead a ten-card deck through three branching acts, each with two possible bosses. Collect three keys to open a hidden fourth act. On its 3×5 board, a push can send a foe over spikes and into a wall. Select the card and target to see exactly where the foe will land and how much health it will lose.

## 快速开始 · Quick start

使用 Node.js 与 npm，项目已在 Node.js 24 上验证。With Node.js 24 and npm installed, run the following commands in the repository.

```sh
npm ci
npm run dev
```

打开终端显示的地址，默认是 [localhost:5174](http://localhost:5174)。首次进入为简体中文，页首的 **中 / EN** 可随时切换语言，并保留当前手牌与选中目标。

Open the address printed by Vite. Choose **New expedition**, or enter a numeric seed to replay the same route. The language toggle works mid-turn. Sound, music and reduced motion are available in Settings.

要离线游玩，可在安装依赖后执行 `npm run build` 和 `npm run preview`，再打开终端显示的本地地址。保留整个 `dist/` 目录，图鉴、残局、工坊和回放会在首次使用时从同一台机器载入。存档跟随浏览器和站点地址。

For offline play, install the dependencies, run `npm run build` and `npm run preview`, then open the local address printed in the terminal. Keep the entire `dist/` directory so the codex, puzzles, workshop and replays can load on demand. Use the same browser and address to resume local saves.

在宽度至少 900px 的桌面窗口中，棋盘、整手牌和回合按钮共用一屏。右栏可滚动查看首领法则与完整卡牌说明，选牌后按 `K` 可以键盘阅读。回到星图会自动对准下一层，按 `Enter` 可进入聚焦的节点。营地操作完成后，焦点优先回到结果横幅。

On desktops at least 900px wide, the board, hand and turn controls share one screen. Scroll the right panel for boss rules or press `K` after selecting a card to read its details. The map centers the next reachable floor. Press `Enter` to enter the focused node. After a camp service, focus goes to the receipt’s deck button.

## 操作速查 · Controls

| 按键 / Key | 简体中文 | English |
| --- | --- | --- |
| `1`–`9` | 选择对应手牌，查看行动预览 | Select a hand card and open its action preview |
| `→` / `↓` / `Tab` | 选牌后切到下一个合法目标 | Cycle to the next legal target |
| `←` / `↑` / `Shift+Tab` | 切到上一个合法目标 | Cycle to the previous legal target |
| `Enter` / `Space` | 确认出牌或激活聚焦的按钮 | Play the selected card or activate a focused button |
| `W` / `A` / `S` / `D` | 向上／左／下／右步移，保留所选手牌 | Step up, left, down or right while keeping the selected card |
| `M` | 依次预览可步移格，按 `Enter` 确认 | Inspect possible steps and press `Enter` to move |
| `V` | 查看射程外敌人与接敌落点 | Inspect distant enemies and tiles that bring them into reach |
| `↑↓←→` | 未选牌时按方向步移，选牌后切目标 | Step while no card is selected, or cycle targets with a card selected |
| `Esc` | 取消选牌或关闭弹窗 | Cancel selection or close a dialog |
| `Z` / `Backspace` | 青格步移后、下一个行动前，撤回这一步并保留选牌 | Undo the teal step before the next action and keep the card selected |
| `K` | 选牌后聚焦关键词，`Esc` 返回卡牌 | Focus the selected card’s keyword panel, then press `Esc` to return |
| `R` | 回溯至本回合开局，每战一次 | Restore this turn’s opening position once per battle |
| `H` / `?` | 打开设置中的快捷键速查 | Open the shortcut card in Settings |
| `L` | 实时切换中英文 | Switch between Chinese and English |
| `C` | 浏览腰带，方向键选槽，`Enter` 瞄准，再确认使用 | Browse belt slots, aim with Enter, then confirm |
| `F1` / `F2` / `F3` | 直接瞄准对应符石。Mac 功能键被系统占用时可用 `C` | Aim a charm directly. Use `C` on Macs with system function keys |
| `0` / `-` | 「深谋广握」下选第十、十一张手牌 | Select hand slots ten and eleven with Deep Hand |
| `E` | 结束回合，逐个观看敌人行动 | End the turn and watch each enemy act |
| `U` | 打开或关闭牌堆，可切换牌组、抽牌堆和弃牌堆 | Open or close the deck inspector and choose a pile |

未选牌时，用 `Tab` 聚焦棋盘，再按 `Shift` + 方向键逐格查看地形与敌方威胁。触屏上先点手牌，轻点目标格查看预览，再点同一格确认。With no card selected, tab to the board and use Shift + arrows to inspect tiles and threats. On touchscreens, select a card, tap a tile to preview it, then tap the same tile to commit.

**试一手 / Try a push.** 输入种子 `9`，选择阵纹剑士，进入第一场战斗。按 `2` 选「裂地猛推」，再按 `D` 免费步移到 C2。盾甲蛮兵将从 D2 移到 E2，经过尖刺并撞墙，共损失 13 点生命。按 `Enter` 结算。Choose seed `9`, start as the Vanguard, enter the first room, press `2` to select Tremor Shove, then `D` to step into range at C2. The preview shows the Shield Brute moving from D2 to E2 and losing 13 HP to the hit, spikes and wall. Press `Enter` to play it.

**结束一场战斗 / Ending a battle.** 按 `E` 后，棋盘会依次标出每名敌人的移动、攻击与误伤。按 `Enter`、`Space` 或点棋盘可以跳过。最后一击落定后，胜利或陨落浮层会列出用了几回合、最高连击和本场触发的破防或反应。再次确认即可领取战利品或查看结算。终局棋盘在演出开始前就已存档。设置中的「减少动态效果」可直接显示结果。

Press `E` to watch each enemy move or attack. Press `Enter`, `Space`, or tap the board to skip. After the final hit, the board shows turns played, peak combo and any boss breaks or elemental reactions. Confirm to claim spoils or view the result. You can refresh during the final hit and resume at this prompt. Reduced motion shows the outcome immediately.

## 玩法 · Field guide

| | 简体中文 | English |
| --- | --- | --- |
| 英雄 / Heroes | 阵纹剑士擅长推撞与格挡。元素织者通过改变地形触发反应。秘术机关师架设炮台、推送爆裂核心。时序影刃留下残影以复刻攻击或回溯。 | The Vanguard pushes and blocks, the Elementalist primes terrain for reactions, the Artificer deploys turrets and explosive cores, and the Chronoblade repeats attacks or rewinds through afterimages. |
| 棋盘 / Board | 撞墙基础伤害为 4，单位相撞时双方各受 5 点伤害。冰面或冰缓会让碰撞伤害翻倍。聚焦敌人查看预告，再用位移改变其命中对象。 | Wall impacts deal 4 base damage. A collision between units deals 5 to each. Ice or Chill doubles the impact. Inspect an enemy's intent, then move pieces to change who it hits. |
| 预览 / Preview | 选牌和目标后，引擎复制当前状态并模拟整次出牌，显示血量、格挡、位移、碰撞、反应与击杀。 | The preview resolves the entire play on a copy of the current state. Check health, block, destination, impacts, reactions and lethal hits before committing. |
| 熔炉 / Forge | 主牌决定瞄准射程，副牌一般随后结算。互换主副可对照最终数值、印记和后续目标。两张素材永久合成一张牌，普通牌有两枚印记槽，传奇牌有三枚。 | The base sets the aiming range. The catalyst usually resolves second. Swap materials to compare the final numbers, sigils and follow-up targets. Two materials become one permanent hybrid. Standard cards hold two distinct sigils, mythic cards three. |
| 远征 / Expedition | 在战斗、商店、事件、营地和熔炉间选路。四职业各 36 张专属牌，另有 12 张中立牌、72 件遗物、20 种符石与 12 种印记。 | Choose a route through battles, shops, events, camps and forges. The card pool spans 156 base cards across four hero sets and the neutral pool, with 72 relics, 20 charms and 12 sigils. |
| 挑战 / Challenges | 每日挑战用本地日期决定种子与两项变律，成绩保存在本机。通关第三幕可为该职业解锁下一阶进阶，最高十阶。 | Each local calendar date sets a seed and two daily modifiers. Scores stay in the browser. Clear Act III to unlock the next Ascension for that hero, up to 10. |

营地和商店的选牌框下方会显示完整牌面。升级列出实际费用或格挡变化，铭刻列出新印记效果与剩余槽位，移除列出牌组张数变化。奇遇和宝箱的结果可在返回星图时查看。

At camp and in shops, the card selector shows the full card and the outcome of an upgrade, imprint or removal. The map receipt lists what you gained or spent at an event or chest.

### 棋子上的战报 · Reading a move

血条与蓝色格挡条旁显示当前数值。选牌或选石后，斜纹标出预计失去或增加的区段，☠ 标记斩杀。火焰、雪花、毒滴和易伤图形各自显示层数。关键词随目标更新，包含本次实际触发的元素反应。预览不会推进随机数。

Each piece shows its current HP, Block and status stacks. Stripes show the exact change and a skull marks a lethal hit. Focus a card to read its range, sigils and resonance. Target-specific rules appear when a move will trigger them. Previews simulate a copy of the board.

**回溯与连击。** 按 R 会恢复本回合抽牌与开场效果结算后的牌堆顺序、随机数、腰带、残影和棋盘。使用次数随战斗保存。旧存档若已在回合中行动，下一回合起可以回溯。碰撞、背刺、反应、共鸣、残影命中或首领破防会累积本回合的连击数。静音和减少动态均可在设置中调整。

**Reset and combo.** Press R once per battle to restore the position after that turn’s opening effects and draw. The reset charge stays spent after a reload. A mid-turn save from an older version gains a checkpoint at its next turn opening. A collision, backstab, reaction, resonance, afterimage hit or boss-break raises the current turn’s combo. Reduced motion keeps a static readout and a single chord per action.

### 战术符石腰带 · Tactical charm belt

每枚符石使用一次，消耗 0 能量。普通战、精英战、首领战的战后掉落率分别为 35%、75%、100%。选牌或跳过时，有空槽的腰带会自动收下掉落符石，回图横幅列出所得。商店基础售价依稀有度为 20、28、40 金，进阶会调整价格。腰带满时可先弃置一枚。图鉴的「战术符石」分类可搜到全部 20 种效果。

A charm takes one belt slot. Select it, inspect the preview and confirm to use it for zero Energy. Unused charms carry into the next room. Battle, elite and boss rewards roll a charm at 35%, 75% and 100% respectively. Shops and some events also supply them. Choosing or skipping a reward card automatically stows its charm if a slot is free. A full belt lets you discard a charm first or leave the drop behind.

| 试用 / Try | 预览时留意 / What to inspect |
| --- | --- |
| 推浪石 / Tidal Stone | 全体敌人从右向左依次向右推 2 格，查看撞墙或连撞的实际损血。 · Push each enemy two tiles right, starting with the rightmost. Check the impact on each piece. |
| 回响石 / Echo Stone | 下一张牌回响一次，伤害与格挡按 60% 结算。 · Your next card echoes once with damage and Block at 60%. |
| 锻造石 / Forge Stone | 查看将升级的最多两张手牌，本战结束后恢复。 · Inspect which two eligible hand cards will be upgraded for this battle. |
| 熔解石 / Melting Stone | 预览当前地形与状态能引爆的反应和伤害，注意范围内的友军。 · Inspect the reactions the current terrain and statuses can ignite, including their effects on allies. |

**五件遗物 / Five relics.** 宽纹腰带将容量扩至五格。炼金扩增器将可放大的符石数值提高 50%，向下取整。星辉石袋在首领战开局向空槽放入一枚稀有符石。御印扣每次用石获得 3 格挡，抄录扣在本战首次用石后抽一张。

Wide Runic Belt expands capacity from three to five. Alchemical Amplifier increases scalable charm values by 50%, rounded down. Starlight Satchel fills a free slot with a rare charm on boss entry. Ward Clasp grants 3 Block per use and Scribe Clasp draws once on the first use in a battle.

### 射程与步移 · Range and movement

| 射程 / Range | 瞄准规则 / Targeting |
| --- | --- |
| 贴身 / Melee | 仅正交相邻 1 格。有长柄符文时延长到 2 格。 · Aim at orthogonally adjacent targets. Longhaft Rune extends reach to two tiles. |
| 中距 / Reach | 曼哈顿距离 1–2。 · Aim one or two tiles away by Manhattan distance. |
| 同行 / Hero row | 直射止于每侧首个单位。贯穿可命中同排多个敌人。 · Direct shots stop at the first piece on each side. Piercing shots can hit multiple enemies in the row. |
| 远程 / Ranged | 距离 2–4，需要一条无阻挡的最短路径。标有「越障」的牌可以抛射。 · Range 2–4 with at least one clear shortest path. Lobbed shots arc over pieces. |
| 自身周围 / Hero cross | 以英雄为中心，含自身或四个正交邻格，具体看牌面。 · Covers the hero or their orthogonal neighbors as indicated on the card. |
| 全场 / Global | 少数高费稀有牌可瞄准棋盘上任意合格目标。 · A few expensive rare cards can aim at any eligible target on the board. |

每回合基础步移次数为 1，可进入绿色的相邻空格并触发地形。通常不耗能，冰缓时消耗 1 能量。青色格表示步移后所选牌可新命中敌人。步移预览给出实际落点、地形和可避开的敌方意图。英雄在敌人右侧时，贴身与中距攻击触发背刺，格挡结算前伤害乘 1.3 并向下取整。

Each turn starts with one tactical step onto a green adjacent empty tile. Entry terrain resolves immediately. The usual cost is zero Energy or one while Chilled. Cyan marks a step that brings an enemy into reach of the selected card. Inspect the landing tile and the enemy intents you would evade. A melee or reach attack from the enemy’s right gains 30% damage, rounded down before Block.

选好牌后，轻点青格即可迈步并继续瞄准。只有一个推荐目标时可直接确认；有多个目标时，用方向键或轻点格子选择。想对青格本身铺地形，可先选「施法瞄准」。在下一个行动前按 `Z` 或点「撤步」可退回落脚前，保留先前已打出的牌和整回合回溯次数。

Tap a teal tile to step with the selected card ready. Confirm the suggested aim when there is only one, or use the arrows or board to choose a target. For terrain spells, **Aim card** lets you cast on the teal tile itself. Before the next action, undoing the step restores its cost and landing effects and keeps earlier plays and your turn-reset charge.

### 熔炉与传奇 · Fusion and elevation

「共鸣雷达」按当前牌组列出可锻造的配方。选一个共鸣，再选一组有序素材，就会填好主副牌。副牌菜单也会标出该顺序能触发的共鸣。相同版本的素材合并展示，双生极意需要两张实体牌。

**Resonance radar** lists recipes your current deck can forge. Choose a resonance and an ordered pair to fill both material slots. The catalyst menu also names the resulting resonance. Identical copies share one listing, and Twin Mastery requires two physical cards.

在熔炉或篝火选两张常规牌。用 **⇄ 互换主/副** 比较射程、结算顺序、奖励印记与金色共鸣。比如「回钩索＋裂地猛推」产生「锁喉处决」，互换后变为「幻影折跃」。**减费调谐** 降低 1 费，最低为零。**强化数值** 使首个可强化的伤害、格挡、反击或机关耐久加 2，没有相应效果时获得 2 格挡。普通熔炉可各融合、铭刻一次。篝火的一次行动也可用来休息或升级。

At a Forge or Campfire, pick two eligible base cards. **Swap base / catalyst** compares the results before you commit. Grapnel followed by Tremor Shove creates Hook Execution. Swapping them produces Phantom Fold. **Cost tuning** lowers the cost by one to a minimum of zero. **Amplify power** adds two to the first eligible damage, Block, counter or construct HP value, or adds two Block when none exists. A Forge offers one fusion and one imprint. A Campfire offers one action, including rest or a card upgrade.

| 配方 / Materials | 共鸣 / Resonance | 实战效果 / Effect |
| --- | --- | --- |
| 击退＋火 / Push + Fire | 焚城冲撞 / Siegefire | 首次碰撞点燃落点十字并造成额外伤害。 · The first push impact ignites and damages the landing cross. |
| 击退＋冰 / Push + Frost | 冰川碎撞 / Glacial Ram | 先施冰缓，碰撞时可碎冰。 · Chill before pushing to enable Shatter on impact. |
| 位移＋近战 / Move + melee | 影袭突进 / Blinkblade | 落地后下一次直接攻击穿甲并加伤。 · The next direct hit after moving pierces Block and gains damage. |
| 格挡＋攻击 / Block + attack | 铁壁反震 / Aegis Reprisal | 直接命中附加当前格挡的一部分。 · Add a share of current Block to each direct hit. |
| 拉近＋近战或范围 / Pull + melee or area | 锁喉处决 / Hook Execution | 拉至身边的敌人承受更多直接伤害。 · Deal bonus direct damage to enemies pulled adjacent. |
| 火＋毒 / Fire + Poison | 瘟火连爆 / Plaguefire | 对元素首个命中敌人施毒并爆燃。 · Poison and detonate the first enemy touched by an element. |
| 雷＋冰 / Shock + Frost | 极寒超导 / Cryocircuit | 沿相连导电格破甲并造成伤害。 · Strip enemy Block and deal damage along connected conduits. |
| 召唤＋击退 / Summon + push | 机关弹射 / Rig Launcher | 将新机关向外弹射。 · Launch the new construct away from the hero. |
| 召唤＋雷或充能 / Summon + Shock or charge | 超频阵列 / Overclock Array | 存活机关额外行动。 · Living constructs take an extra action. |
| 抽牌＋零费或返能 / Draw + zero cost or refund | 思维超流 / Thoughtflow | 本回合第三张及以后打出可回能。 · Refund Energy on the third or later play of the turn. |
| 行攻击＋击退 / Row attack + push | 串刺贯推 / Skewering Tide | 推开本次行攻击命中的存活敌人。 · Push surviving enemies hit by the row attack. |
| 易位或背刺＋攻击 / Swap or backstab + attack | 幻影折跃 / Phantom Fold | 打出共鸣牌后恢复步数。 · Regain a tactical step after playing this hybrid. |
| 两张同名牌 / Two matching cards | 双生极意 / Twin Mastery | 主效果数值放大，执行一组。 · Amplify and resolve one set of base effects. |
| 两张均至少 2 费 / Both cost at least 2 | 秘术超载 / Arcane Overload | 费用封顶、抽牌、首击加伤并获得回响。 · Cap the cost, draw, boost the first hit and gain Echo. |

第二、三幕的**远古熔炉**共享每局一次的传奇升华。选择一张融合牌检查黑金成品，确认后增强共鸣并开放第三个印记槽。可在「图鉴 → 融合共鸣谱 & 神牌名人堂」查看 14 种配方的具体数值以及实际收藏的传奇牌和印记。

**Ancient Forges** in Acts II and III share one elevation per expedition. Preview and confirm a fused card to amplify its resonance and unlock its third sigil slot. The **Resonance recipes & Mythic hall** journal tab lists the exact values for all 14 recipes and keeps the actual mythic cards you earned, including their sigils.

### 融合与射程遗物 · Forge and range relics

| 遗物 / Relic | 效果 / Effect |
| --- | --- |
| 随身坩埚 / Pocket Crucible | 每战首次打出满足配方的两张基础牌，生成零费临时融合牌。手满置于抽牌堆顶，打出后消散。 · The first compatible pair played each battle creates a free temporary hybrid in hand, or on top of the draw pile if the hand is full. It exhausts on play. |
| 长柄符文 / Longhaft Rune | 贴身射程延长至 2 格，保留背刺。 · Extend melee reach to two and retain backstab. |
| 共鸣音叉 / Resonance Fork | 共鸣附加伤害增加 35%，向下取整。 · Gain 35% extra resonance bonus damage, rounded down. |
| 观星照尺 / Sightline Glass | 每回合首次打出同行或远程攻击牌，获得 4 格挡。 · Gain four Block on the first row or ranged attack card each turn. |
| 回声金箔 / Echo Foil | 每回合首次打出共鸣牌，抽 1 张。 · Draw one on the first resonant card each turn. |
| 玄金纺锤 / Gilt Spindle | 每战首次打出传奇牌，获得 1 步和 1 能量。 · Gain one step and one Energy on the first mythic card each battle. |

标题页分别显示进行中的标准与自定义远征，以及各自的职业、幕数和当前生命。结算页可以刷新，可按原种子重试或用同职业开启新种子。返回标题会清理已结束的活动存档，图鉴、战史、进阶和回放继续保留。要跨浏览器恢复当前局面，可导出并导入 RD1 分享码。

The title screen shows your active standard and custom expeditions with their hero, act and current HP. You can refresh the results screen, retry the same seed, or start a fresh seed with the same hero. Returning to the title clears the finished save and keeps your codex, history, unlocks and replays. Export an **RD1** code to resume a position in another browser.

从选角到结算都可以查看构筑。职业卡列出历史胜场、解锁进阶和两张核心起始牌。图鉴可按名称或机制查找卡面和敌人立绘。星图顶部显示本幕实际首领，聚焦节点可追踪来路与后续房间，触屏可长按预览。状态栏的遗物徽章可查看规则和触发计数。到达结算页后可展开完整牌组，或点「复制本局战报」分享本局的传奇、融合牌与遗物。

Hero selection shows wins, unlocked Ascension and two signature starting cards. Search the illustrated codex by name or mechanic. The map reveals the act boss up front. Focus a node or hold it on touch to trace its routes, and inspect a relic badge for its rule and counters. On the results screen, expand the final deck or choose **Copy battle report** to share its mythic cards, fusion core and relics.

## 首领战 · Boss encounters

首领居中，精英护卫从侧翼切入。第二、三幕的另一侧还有一名普通敌人。按 `M` 检查走位后还会受到哪些预告攻击。巨岩守卫与星穹织弈者身上的「荆刺」会在它们被牌伤及并存活时反击，每张牌最多一次。第一阶段反击 5 点，第二阶段 8 点。先叠格挡、用高伤害单击，或让机关在回合末开火，都能减少损血。

Bosses start near the center with an elite on one flank. In Acts II and III, a regular enemy holds the other wing. Press `M` to inspect which attacks a step will avoid. The Warden and the Grandmaster retaliate once per damaging card they survive, for 5 damage in phase I and 8 in phase II. Block absorbs the retaliation. A heavy hit or an end-of-turn turret volley can save health.

前三幕每幕从两位首领中抽取一位。第一回合，它们的生命最多降到最大生命的一半（向下取整），第二回合解除开场护印。首领血条旁的法则徽章可用键盘聚焦、悬停或轻触查看。选牌预览会显示护印实际抵消的数值。
Each regular boss has an opening ward. Its HP floor is half its maximum HP, rounded down, for turn one. Inspect the rule beside its health bar or select a card and target to see the ward’s effect.

| 首领 / Boss | 破局手段 | Counterplay |
| --- | --- | --- |
| 巨岩守卫 / Monolith Warden | 让守卫和自己的石柱相撞。碎甲造成 14 点伤害、两层易伤并打断重击；边缘地震会再立石柱。 | Ram either piece into the other for 14 damage, two Vulnerable, and a heavy-strike interrupt. |
| 铁链典狱长 / Chain Warden | 钩锁蓄力时限制跨行。推拉典狱长使其实际换格，或与它换位，可断锚清盾并眩晕。 | While a row is shackled, displace or swap the Warden to snap its anchor, clear Block and stun it. |
| 双生熔炉核心 / Twin Crucible | 极性每回合轮转，同极免疫、异极与融化增伤 50%。触发克制反应或撞入反极炉核可造成 22 点伤害，清空三格蓄能和全场格挡。 | Counter the current polarity or collide the core with its owner to empty the gauge, clear all Block and deal 22 damage. |
| 雷霆织机 / Voltaic Loom | 开场全盘导电。用冰或火覆盖关键节点可断路反噬 18 点，二阶段为 24 点。也可改造地形躲开放电区。 | Paint the marked junction with Frost or Fire for 18 backlash damage, rising to 24 in phase II. Cut the conductive path to escape discharge. |
| 星穹织弈者 / Astral Grandmaster | 推开星镜可截断 16 点激光，推首领入线能反伤。每五张牌触发回应；半血后回合末以英雄或机关占住天元，下一回合得 1 能量、主动伤害 +4。 | Break the line between the mirrors or put the boss in its beam. Every fifth card draws a response. Hold a seal at turn end for +1 Energy and +4 damage next turn. |
| 时砂吞噬者 / Chrono Maw | 查看未来两回合连招。花 1 能量拆除碎片，或承受倒计时结束的 6 点穿甲。传奇出牌或推入时砂裂隙每回合首次破盾并反噬 14。 | Read two future intents. Disarm a shard for 1 Energy before it deals 6 piercing damage. A Mythic play or forced rift landing breaks the shield once per turn. |

### 星穹秘钥与真结局 · Keys and the true ending

精英战后可额外领**红钥**。在宝箱放弃遗物可得**蓝钥**，照收金币。用一次营地行动锻造**金钥**会结束该次营地访问。集齐后，在第三幕奖励界面选好牌，可选择三幕凯旋或进入「弈界本源」。

Claim the **Red Key** alongside elite rewards, trade a treasure’s relic for the **Blue Key** while keeping its gold, and spend a camp visit on the **Gold Key**. At the Act III reward screen choose a card, then finish the expedition or open the Rift.

**裂隙主宰 / The Rift Sovereign** 的星盘会让所有棋子循环位移并改写一整行或列地形。抢占锚点可破盾、反噬 14 并取消本轮移位；下一轮锚点冷却，需按预告安排落点。前两回合分别保留至少 2/3 和 1/3 生命。击败后自动解锁「裂隙归寂」徽章与成就。

The Sovereign shifts every piece and rewrites a strip of terrain. Claim the anchor to break its shield and cancel the shift. The anchor cools down for the next turn. Its first two HP floors are two thirds and one third, and both phases show their remaining damage budget. Victory unlocks the permanent **Riftfall** badge and achievement.

## 残影、残局与星塔 · Afterimages, puzzles and the tower

**时序影刃。** 用种子 `0` 开局，第一战从 B2 向右步移到 C2。折光沙漏在 B2 留下一枚影。选「折时斩」瞄准 D2，预览会分别列出本体与残影的伤害；改选「回身诀」则能消耗这枚影回到 B2。每回合第一次主动移位都会留影，最多同时保留两枚。用本职业的专属牌作材料，可以分别配齐全部 14 种共鸣。

**Chronoblade.** Start with seed `0` and step right to C2. The Refracting Hourglass leaves an image on B2. Aim Split-second Cut at D2 to see both hits, or play Rewind Guard to return to B2. Each image uses its own range, line of sight and backstab angle. You may keep two images across turns.

**大师残局。** 从主界面选题，在第一回合内消灭全部敌人。可展开提示、重试，或返回远征。每道题都可从头重玩；手册「残局与星塔」保存最少行动数。20 题最短解从 1 步递进至 6 步，残局与远征分别续存。

**Master puzzles.** Choose one of twenty positions from the title screen. Defeat all enemies before turn two. Hints and retries are always available. The journal tracks your fewest actions for each puzzle. A puzzle save and an expedition save can coexist.

**无尽星塔。** 普通或真结局获胜后选择入塔，保留牌组、传奇升华和遗物。每三幕进入下一轮，敌方基础生命加成逐轮增加 30 个百分点，力量逐轮增加 2。可在星图选择退塔，手册记录最高轮次、幕和已进入房间数。

**Endless Star Tower.** After a standard or true victory, continue with your existing deck, mythics and relics. Every three acts advance a cycle. Each cycle adds another 30% of base enemy HP and 2 Strength on top of Ascension. Retire from the map to finish the climb.

## 自定义远征、残局工坊与教程 · Custom runs, workshop and tutorial

**自定义模式 / Custom mode.** 选择四职业之一、种子和任意变律组合。可以让 156 张牌进入商店与奖励混池，带着两件首领遗物从免费熔炉出发，或者让每回合地形随机改变。「精英远征」将普通遭遇升为精英。RC1 分享同一个开局，自定义进度另槽保存，标准进阶、历史和每日榜单独计分。

Choose a hero, a seed and any combination of 15 modifiers. Open Library puts all 156 base cards in shops and rewards. Opening Forge, Twin Heirlooms, Glass Cannon and Endless Steps can all run together. Export an RC1 code to share the starting configuration. Custom expeditions have their own save slot and play unranked.

**残局工坊 / Puzzle workshop.** 在「大师残局」进入工坊，选择一格，更换地形、移动英雄或设置敌人的生命、意图与朝向。调整初始手牌和能量后按「验证最短解」。达到搜索限额时可继续深入，找到解后可导出 RP1。导入会重新验题并开始试玩，草稿和试玩进度可刷新恢复。

Open the workshop from Master puzzles. Select a tile to place terrain and pieces, choose each enemy’s opening move and facing, then set your hand and Energy. Verification searches legal game actions in breadth-first order on a browser worker. A solved board shows the fewest moves. A search that reaches its budget can be retried at a higher limit. Import an RP1 puzzle to verify and play it.

**实战教程 / Field tutorial.** 标题页可开始、跳过或重温三步练习。按 D 从 B2 切入射程，预览并打出 13 点推撞伤害，在熔炉互换冰火素材后触发融化。

From the title screen, play, skip or revisit the three-step tutorial. Step into range, shove a foe over spikes into a wall and forge a frost/fire card to trigger Melt. Your expedition stays in its own save slot.

| 代码 / Code | 用途 / Purpose |
| --- | --- |
| `RD1:` | 恢复远征进度与当前战斗 · Resume an expedition at its saved position |
| `RR1:` | 从确定性操作序列观看战斗 · Watch a battle replay from its recorded inputs |
| `RC1:` | 用同英雄、种子与变律重新开局 · Start the same custom setup |
| `RP1:` | 重新验题并试玩自制残局 · Verify and play a workshop puzzle |

## 演出与战局回放 · Presentation and replays

棋盘随四幕切换石廊、炉心、星穹与裂隙场景。碰撞与元素反应各有图形和合成音色。设置中的「减少动态效果」和系统减弱动态偏好同时生效，音乐与音效可分别静音。

选中新共鸣配方时会响起双音，传奇升华以三音钟鸣收尾。青格步移和撤步的落子声方向相反，符石与遗物触发各有短促提示。陨落时响起下行和弦。按 `H` 或 `?` 可打开设置与快捷键速查卡。

A bright dyad marks a resonant recipe or combat trigger. Mythic elevation rings three bell tones. A teal step and its undo have paired placement sounds, charms and relics have distinct pings, and defeat closes on a descending chord. Press `H` or `?` for Settings and the keyboard reference.

页首 **回放** 保存最近一战和最多四场较早战斗，优先保留首领战、共鸣、碰撞、元素反应、残影命中或已解残局。从列表选一场，按左右方向键单步或按「播放」，可选 1×、2×、4×。每一步显示血量、格挡、落点、地形和资源的实际变化。点「导出回放码」后用 `⌘C` 复制；另一浏览器在同一面板粘贴 `RR1:` 代码即可观看。远征续玩仍使用 `RD1:` 分享码。载入旧战斗时，回放从恢复的局面开始。

Each act has its own animated board and synthesized soundscape. Collision and reaction effects respect reduced motion and separate audio controls. Open **Replays** to see the latest battle and up to four earlier highlights. Step with the arrow keys or play at 1×, 2× or 4× speed. Export a selected `RR1:` code to watch it in another browser. Playback runs on a separate board. A battle resumed from an older save begins recording at its restored position.

## 工程验证 · Verification

| 命令 / Command | 检查内容 / Coverage |
| --- | --- |
| `npm run typecheck` | 全项目严格类型检查，另用纯 ECMAScript 库编译引擎 · Strict project types and a separate DOM-free engine check |
| `npm test` | 机制、存档、融合与确定性，包括 5,000 回合实战、符石和回合回溯重放 · Mechanics, saves, fusion and 5,000 chaos turns including charm use and turn resets |
| `npm run build` | 构建可部署的静态站点至 `dist/` · Build the static release in `dist/` |
| `npm run bench:balance` | 四职业各 50 局 A0，高阶 A5/A10 各 40 局，另有 120 局三钥远征。共 400 局，记录 20 种符石及七位首领分档交战结果 · 400 expeditions with per-charm usage and encounters for all seven bosses across three difficulty levels |
| `npm run test:e2e` | 构建后启动生产预览，用 Google Chrome 验证桌面与 390px 触屏布局 · Build, serve and test the release in desktop and 390px touch Chrome |

E2E 使用本机 Google Chrome。尚未安装时执行 `npx playwright install chrome`。平衡报告列出各阶胜率、冷门牌的提供／选择／使用次数、战术动作与循环护栏。用 `npm run bench:balance -- --json` 导出逐局数据，或用 `--seeds=10` 做短跑。加 `--compare-steps` 可对照同批 A0 种子下主动走位与优先原地出牌的差别。

The E2E suite launches the Google Chrome channel. Install it with `npx playwright install chrome` if needed. The balance report includes win rates by difficulty, offers, picks and plays for the previously unused cards, tactical actions and loop guards. Pass `--json` for per-run data or `--seeds=10` to sample ten paired seeds per hero at each difficulty. Add `--compare-steps` to replay the paired A0 sample with a card-first movement policy.

**M30 发布实测 / Release results**

| 固定种子 AI 路线 / Seeded AI route | A0 | A5 | A10 |
| --- | --- | --- | --- |
| 标准通关 / Standard wins | 200/200 | 38/40 | 21/40 |
| 三钥真结局 / True-ending wins | 39/40 | 38/40 | 26/40 |

1,315 项 Vitest 通过。5,000 回合混沌重放逐次核对 26,248 个输入，包括 895 次整回合回溯与 459 次青格步移后撤步。400 局固定种子 AI 远征使用 3,036 枚符石，1,293 场首领战中有 1,041 场触发机制反制，首回合击杀为 0。

All 1,315 Vitest tests passed. Independent simulations matched after each of 26,248 inputs across 5,000 turns, including 895 turn resets and 459 approach-and-undo pairs. The 400 seeded AI expeditions consumed 3,036 charms. Of 1,293 boss fights, 1,041 involved a boss countermechanic and zero ended in a turn-one boss kill.

Chrome 冷开标题页只请求一份 351.71 kB 的 JavaScript（gzip 141.12 kB）。图鉴、工坊、谜题和回放在首次使用时加载。生产 Chrome 四视口回归 328/328 通过，零重试。两种 MacBook 战斗窗口均无纵向滚动，选牌位移为 0px。390×844 触屏无横向溢出。

Cold launch fetches one 351.71 kB JavaScript entry (141.12 kB gzipped). The codex, workshop, puzzles and replays load on demand. Production Chrome passed all 328 tests across four viewports with zero retries. On both MacBook sizes, battle fit in one viewport and selecting a card shifted the board by zero pixels. The 390×844 touch layout stayed within the screen width. [逐阶段验收记录 / Verification log](PROGRESS.md)

视觉由 SVG 与 CSS 绘制，声音由 Web Audio 实时合成。无界面 TypeScript 引擎在 Node 中也能逐步重放同一种子与行动序列。规则、验收标准与逐阶段实测记录见 [SPEC.md](SPEC.md)、[MILESTONES.md](MILESTONES.md) 和 [PROGRESS.md](PROGRESS.md)。

SVG and CSS draw the game, and Web Audio synthesizes its sound. The headless TypeScript engine can replay the same seed and actions in Node. Read the [game specification](SPEC.md), [milestone criteria](MILESTONES.md) and [verification log](PROGRESS.md) for the rules and measured results.
