import { allCards } from '../cards/catalog';
import type { HeroId } from '../cards/types';
import { heroes } from '../heroes';
import { PRNG } from '../prng';
import { relics as relicCatalog, starterRelics } from '../relics/catalog';
import { createRun, type RunState } from '../run/runState';
import { rewardPool } from '../run/shop';
import { applyBotAction, nextBotAction, type BotAction, type Expedition } from './bot';
import { defaultLimits, type RunLimits } from './runner';
import type { StepPolicy } from './tactics';

export type DraftPolicy = 'planner' | 'explore';

export interface EncounterSample {
  act: number;
  roomType: string;
  foesKey: string;
  hpLost: number;
  turns: number;
  defeat: boolean;
}

export interface TelemetryRun {
  seed: number;
  hero: HeroId;
  ascension: number;
  policy: DraftPolicy;
  expedition: Expedition;
  outcome: 'victory' | 'defeat' | 'guard';
  failure?: string;
  act: number;
  rooms: number;
  turns: number;
  battles: number;
  finalHp: number;
  maxHp: number;
  deckSize: number;
  fusions: number;
  mythics: number;
  relics: string[];
  ownedCards: string[];
  cardsOffered: Record<string, number>;
  cardsPicked: Record<string, number>;
  cardsPlayed: Record<string, number>;
  encounters: EncounterSample[];
}

export interface MonteCarloTask {
  seed: number;
  hero: HeroId;
  ascension: number;
  policy: DraftPolicy;
  expedition: Expedition;
}

function inc(map: Record<string, number>, key: string, delta = 1): void {
  map[key] = (map[key] ?? 0) + delta;
}

function maybeExploreDraft(run: RunState, action: BotAction, rng: PRNG, epsilon: number): BotAction {
  if (action.kind === 'reward' && run.reward && run.reward.cards.length > 0 && rng.chance(epsilon)) {
    // 85% chance pick a random offered card, 15% skip (prevents over-bloating deck)
    const pick = rng.chance(0.85) ? rng.nextInt(run.reward.cards.length) : null;
    return { ...action, index: pick };
  }
  if (action.kind === 'leave' && run.phase === 'shop' && run.shop && rng.chance(epsilon * 0.6)) {
    const affordableCards = run.shop.offers.filter((o) => !o.sold && o.card && o.price <= run.gold);
    if (affordableCards.length > 0) {
      const chosen = rng.pick(affordableCards);
      return { kind: 'buy', id: chosen.id };
    }
  }
  return action;
}

export function simulateTelemetryRun(
  task: MonteCarloTask,
  limits: RunLimits = defaultLimits,
  steps: StepPolicy = 'plan',
  exploreEpsilon = 0.35
): TelemetryRun {
  const { seed, hero, ascension, policy, expedition } = task;
  const run = createRun(seed, hero, { ascension });
  const draftRng = new PRNG((seed ^ 0x9e3779b9) >>> 0);

  const cardsOffered: Record<string, number> = {};
  const cardsPicked: Record<string, number> = {};
  const cardsPlayed: Record<string, number> = {};
  const encounters: EncounterSample[] = [];
  const everOwnedCards = new Set<string>();
  const everOwnedRelics = new Set<string>(run.relics);

  const recordDeck = () => {
    for (const c of run.deck) {
      everOwnedCards.add(c.id);
      if (c.fusedFrom) {
        for (const src of c.fusedFrom) everOwnedCards.add(src);
      }
    }
    for (const r of run.relics) everOwnedRelics.add(r);
  };
  recordDeck();

  let actions = 0;
  let roomActions = 0;
  let playsThisTurn = 0;
  let turns = 0;
  let battles = 0;
  let fusions = 0;
  let mythics = 0;
  let failure: string | undefined;

  let curBattleStartHp = run.hp;
  let curBattleAct = run.act;
  let curBattleRoom = 'battle';
  let curBattleFoes = '';

  while (run.phase !== 'victory' && run.phase !== 'defeat') {
    const combat = run.combat;
    if (actions >= limits.maxActions || (combat && combat.turn > limits.maxBattleTurns)) {
      failure = actions >= limits.maxActions ? 'run action limit' : 'combat turn limit';
      break;
    }
    if (roomActions >= (limits.maxRoomActions ?? 600)) {
      failure = 'room action limit';
      break;
    }

    let action = nextBotAction(run, playsThisTurn, steps, expedition);
    if (policy === 'explore') {
      action = maybeExploreDraft(run, action, draftRng, exploreEpsilon);
    }

    const playedCardId = action.kind === 'play' ? combat?.hand[action.index]?.id : undefined;
    const shopOffer = action.kind === 'buy' ? run.shop?.offers.find((o) => o.id === action.id) : undefined;
    const rewardCard = action.kind === 'reward' && action.index !== null ? run.reward?.cards[action.index] : undefined;

    if (action.kind === 'reward') {
      for (const c of run.reward?.cards ?? []) inc(cardsOffered, c.id);
    }

    const finishingCombat = action.kind === 'finish' && combat ? combat : undefined;

    if (action.kind === 'done' || !applyBotAction(run, action)) {
      failure = `illegal ${action.kind} at ${run.phase}`;
      break;
    }

    actions++;
    roomActions = action.kind === 'enter' ? 0 : roomActions + 1;

    if (playedCardId) {
      inc(cardsPlayed, playedCardId);
      playsThisTurn++;
    }
    if (rewardCard) {
      inc(cardsPicked, rewardCard.id);
      everOwnedCards.add(rewardCard.id);
    }
    if (shopOffer?.card) {
      inc(cardsPicked, shopOffer.card.id);
      everOwnedCards.add(shopOffer.card.id);
    }
    if (action.kind === 'fuse') fusions++;
    if (action.kind === 'elevate') mythics++;

    if (action.kind === 'enter' && run.phase === 'shop') {
      for (const o of run.shop?.offers ?? []) {
        if (o.card) inc(cardsOffered, o.card.id);
      }
    }

    if (action.kind === 'enter' && run.combat) {
      battles++;
      turns++;
      playsThisTurn = 0;
      curBattleStartHp = run.hp;
      curBattleAct = run.act;
      curBattleRoom = run.map.find((n) => n.id === run.nodeId)?.type ?? 'battle';
      curBattleFoes = run.combat.units
        .filter((u) => u.kind === 'enemy')
        .map((u) => u.templateId)
        .sort()
        .join(' + ');
    }

    if (action.kind === 'end') {
      playsThisTurn = 0;
      if (combat?.outcome === 'active') turns++;
    }

    if (finishingCombat) {
      const hpAfter = Math.max(0, run.hp);
      encounters.push({
        act: curBattleAct,
        roomType: curBattleRoom,
        foesKey: curBattleFoes || 'unknown',
        hpLost: Math.max(0, curBattleStartHp - hpAfter),
        turns: finishingCombat.turn,
        defeat: finishingCombat.outcome === 'defeat' || run.hp <= 0,
      });
      recordDeck();
    } else if (action.kind === 'buy' || action.kind === 'reward' || action.kind === 'event' || action.kind === 'fuse') {
      recordDeck();
    }
  }

  recordDeck();
  const outcome: TelemetryRun['outcome'] =
    run.phase === 'victory' || run.phase === 'defeat' ? run.phase : 'guard';

  return {
    seed,
    hero,
    ascension,
    policy,
    expedition,
    outcome,
    failure,
    act: run.act,
    rooms: run.visited.length,
    turns,
    battles,
    finalHp: Math.max(0, run.hp),
    maxHp: run.maxHp,
    deckSize: run.deck.length,
    fusions,
    mythics,
    relics: [...everOwnedRelics],
    ownedCards: [...everOwnedCards],
    cardsOffered,
    cardsPicked,
    cardsPlayed,
    encounters,
  };
}

// ---- Statistical helpers ----

export function wilsonCI(wins: number, n: number, z = 1.96): [number, number] {
  if (n <= 0) return [0, 0];
  const p = wins / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

export function twoPropZ(w1: number, n1: number, w2: number, n2: number): number {
  if (n1 < 5 || n2 < 5) return 0;
  const p1 = w1 / n1;
  const p2 = w2 / n2;
  const pooled = (w1 + w2) / (n1 + n2);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
  if (se === 0) return 0;
  return (p1 - p2) / se;
}

export interface CohortStat {
  hero: HeroId;
  ascension: number;
  policy: DraftPolicy;
  runs: number;
  wins: number;
  defeats: number;
  guards: number;
  winRate: number;
  ciLow: number;
  ciHigh: number;
  avgAct: number;
  avgTurns: number;
  avgDeckSize: number;
  avgFusions: number;
}

export type CardBalanceTag = 'OP' | 'TRAP' | 'DEAD' | 'HIDDEN_GEM' | 'BALANCED' | 'LOW_SAMPLE';

export interface CardBalanceStat {
  id: string;
  name: string;
  hero: string;
  rarity: string;
  cost: number;
  offeredPlanner: number;
  pickedPlanner: number;
  pickRatePlanner: number;
  runsWith: number;
  winsWith: number;
  winRateWith: number;
  baselineWinRate: number;
  lift: number;
  zScore: number;
  totalPlays: number;
  tag: CardBalanceTag;
}

export interface RelicBalanceStat {
  id: string;
  name: string;
  rarity: string;
  isStarter: boolean;
  runsWith: number;
  winsWith: number;
  winRateWith: number;
  baselineWinRate: number;
  lift: number;
  zScore: number;
  tier: 'S' | 'A' | 'B' | 'C' | 'D' | 'N/A';
}

export interface EncounterWallStat {
  act: number;
  roomType: string;
  foesKey: string;
  fights: number;
  defeats: number;
  defeatRate: number;
  avgHpLost: number;
  maxHpLost: number;
  avgTurns: number;
}

export interface MonteCarloSummary {
  totalRuns: number;
  totalBattles: number;
  totalTurns: number;
  guardFailures: number;
  overallWinRate: number;
  cohorts: CohortStat[];
  cards: CardBalanceStat[];
  relics: RelicBalanceStat[];
  deadliestEncounters: EncounterWallStat[];
  starterCardIds: string[];
}

export function aggregateMonteCarlo(runs: readonly TelemetryRun[]): MonteCarloSummary {
  const starterCardIds = new Set<string>();
  for (const h of heroes) {
    for (const c of h.starterDeck()) starterCardIds.add(c.id);
  }
  const starterRelicIds = new Set<string>(Object.values(starterRelics));
  const cardMeta = new Map(allCards.map((c) => [c.id, c]));
  const rewardEligible = new Set(heroes.flatMap((h) => rewardPool(h.id).map((c) => c.id)));

  // 1. Cohorts (hero x ascension x policy)
  const cohortMap = new Map<string, TelemetryRun[]>();
  let totalBattles = 0;
  let totalTurns = 0;
  let guardFailures = 0;
  let totalWins = 0;

  for (const r of runs) {
    totalBattles += r.battles;
    totalTurns += r.turns;
    if (r.outcome === 'guard') guardFailures++;
    if (r.outcome === 'victory') totalWins++;
    const key = `${r.hero}|${r.ascension}|${r.policy}`;
    const list = cohortMap.get(key) ?? [];
    list.push(r);
    cohortMap.set(key, list);
  }

  const cohorts: CohortStat[] = [];
  const cohortBaseline = new Map<string, { wins: number; n: number; wr: number }>();

  for (const [key, list] of cohortMap.entries()) {
    const first = list[0];
    const wins = list.filter((r) => r.outcome === 'victory').length;
    const defeats = list.filter((r) => r.outcome === 'defeat').length;
    const guards = list.filter((r) => r.outcome === 'guard').length;
    const [ciLow, ciHigh] = wilsonCI(wins, list.length);
    const wr = wins / list.length;
    cohortBaseline.set(key, { wins, n: list.length, wr });
    cohorts.push({
      hero: first.hero,
      ascension: first.ascension,
      policy: first.policy,
      runs: list.length,
      wins,
      defeats,
      guards,
      winRate: wr,
      ciLow,
      ciHigh,
      avgAct: list.reduce((s, r) => s + r.act, 0) / list.length,
      avgTurns: list.reduce((s, r) => s + r.turns, 0) / list.length,
      avgDeckSize: list.reduce((s, r) => s + r.deckSize, 0) / list.length,
      avgFusions: list.reduce((s, r) => s + r.fusions, 0) / list.length,
    });
  }
  cohorts.sort((a, b) => a.ascension - b.ascension || a.policy.localeCompare(b.policy) || a.hero.localeCompare(b.hero));

  // 2. Card lift analysis (stratified against each run's own hero+ascension+policy baseline!)
  const cardAcc = new Map<
    string,
    {
      offeredPlanner: number;
      pickedPlanner: number;
      runsWith: number;
      winsWith: number;
      expectedWins: number;
      runsWithout: number;
      winsWithout: number;
      totalPlays: number;
    }
  >();
  const getCardAcc = (id: string) => {
    let v = cardAcc.get(id);
    if (!v) {
      v = {
        offeredPlanner: 0,
        pickedPlanner: 0,
        runsWith: 0,
        winsWith: 0,
        expectedWins: 0,
        runsWithout: 0,
        winsWithout: 0,
        totalPlays: 0,
      };
      cardAcc.set(id, v);
    }
    return v;
  };

  for (const r of runs) {
    const cKey = `${r.hero}|${r.ascension}|${r.policy}`;
    const baseWr = cohortBaseline.get(cKey)?.wr ?? 0;
    const won = r.outcome === 'victory' ? 1 : 0;
    const ownedSet = new Set(r.ownedCards);

    if (r.policy === 'planner') {
      for (const [cid, cnt] of Object.entries(r.cardsOffered)) getCardAcc(cid).offeredPlanner += cnt;
      for (const [cid, cnt] of Object.entries(r.cardsPicked)) getCardAcc(cid).pickedPlanner += cnt;
    }
    for (const [cid, cnt] of Object.entries(r.cardsPlayed)) getCardAcc(cid).totalPlays += cnt;

    for (const cid of ownedSet) {
      if (!cardMeta.has(cid)) continue;
      const a = getCardAcc(cid);
      a.runsWith++;
      a.winsWith += won;
      a.expectedWins += baseWr;
    }
  }

  const cards: CardBalanceStat[] = [];
  for (const c of allCards) {
    if (starterCardIds.has(c.id) && !rewardEligible.has(c.id)) continue;
    const a = getCardAcc(c.id);
    const pickRate = a.offeredPlanner > 0 ? a.pickedPlanner / a.offeredPlanner : 0;
    const wrWith = a.runsWith > 0 ? a.winsWith / a.runsWith : 0;
    const baseWr = a.runsWith > 0 ? a.expectedWins / a.runsWith : 0;
    const lift = a.runsWith > 0 ? wrWith - baseWr : 0;
    // Compare against stratified expected wins (1-sample Z vs cohort-matched baseline)
    const se = a.runsWith > 0 ? Math.sqrt(Math.max(baseWr * (1 - baseWr), 0.01) / a.runsWith) : 1;
    const zScore = a.runsWith >= 20 ? lift / se : 0;

    let tag: CardBalanceTag = 'BALANCED';
    if (a.offeredPlanner >= 40 && pickRate < 0.03) {
      tag = 'DEAD';
    } else if (a.runsWith < 25) {
      tag = 'LOW_SAMPLE';
    } else if (lift >= 0.07 && zScore >= 2.0) {
      tag = pickRate < 0.15 && a.offeredPlanner >= 30 ? 'HIDDEN_GEM' : 'OP';
    } else if (lift <= -0.07 && zScore <= -2.0) {
      tag = 'TRAP';
    }

    cards.push({
      id: c.id,
      name: c.name.zh,
      hero: c.hero,
      rarity: c.rarity,
      cost: c.cost,
      offeredPlanner: a.offeredPlanner,
      pickedPlanner: a.pickedPlanner,
      pickRatePlanner: pickRate,
      runsWith: a.runsWith,
      winsWith: a.winsWith,
      winRateWith: wrWith,
      baselineWinRate: baseWr,
      lift,
      zScore,
      totalPlays: a.totalPlays,
      tag,
    });
  }
  cards.sort((a, b) => b.lift - a.lift || b.runsWith - a.runsWith);

  // 3. Relic Tier List
  const relicAcc = new Map<string, { runsWith: number; winsWith: number; expectedWins: number }>();
  for (const r of runs) {
    const cKey = `${r.hero}|${r.ascension}|${r.policy}`;
    const baseWr = cohortBaseline.get(cKey)?.wr ?? 0;
    const won = r.outcome === 'victory' ? 1 : 0;
    for (const rid of new Set(r.relics)) {
      let a = relicAcc.get(rid);
      if (!a) {
        a = { runsWith: 0, winsWith: 0, expectedWins: 0 };
        relicAcc.set(rid, a);
      }
      a.runsWith++;
      a.winsWith += won;
      a.expectedWins += baseWr;
    }
  }

  const relics: RelicBalanceStat[] = [];
  for (const rel of relicCatalog) {
    const a = relicAcc.get(rel.id) ?? { runsWith: 0, winsWith: 0, expectedWins: 0 };
    const wrWith = a.runsWith > 0 ? a.winsWith / a.runsWith : 0;
    const baseWr = a.runsWith > 0 ? a.expectedWins / a.runsWith : 0;
    const lift = a.runsWith > 0 ? wrWith - baseWr : 0;
    const se = a.runsWith > 0 ? Math.sqrt(Math.max(baseWr * (1 - baseWr), 0.01) / a.runsWith) : 1;
    const zScore = a.runsWith >= 20 ? lift / se : 0;
    let tier: RelicBalanceStat['tier'] = 'N/A';
    if (a.runsWith >= 20 && !starterRelicIds.has(rel.id)) {
      if (lift >= 0.08 && zScore >= 2.0) tier = 'S';
      else if (lift >= 0.03) tier = 'A';
      else if (lift >= -0.03) tier = 'B';
      else if (lift >= -0.08) tier = 'C';
      else tier = 'D';
    }
    relics.push({
      id: rel.id,
      name: rel.name.zh,
      rarity: rel.rarity,
      isStarter: starterRelicIds.has(rel.id),
      runsWith: a.runsWith,
      winsWith: a.winsWith,
      winRateWith: wrWith,
      baselineWinRate: baseWr,
      lift,
      zScore,
      tier,
    });
  }
  relics.sort((a, b) => Number(a.isStarter) - Number(b.isStarter) || b.lift - a.lift);

  // 4. Deadliest encounters
  const encMap = new Map<
    string,
    { act: number; roomType: string; foesKey: string; fights: number; defeats: number; hpLost: number; maxHpLost: number; turns: number }
  >();
  for (const r of runs) {
    for (const e of r.encounters) {
      const k = `${e.act}|${e.roomType}|${e.foesKey}`;
      let v = encMap.get(k);
      if (!v) {
        v = { act: e.act, roomType: e.roomType, foesKey: e.foesKey, fights: 0, defeats: 0, hpLost: 0, maxHpLost: 0, turns: 0 };
        encMap.set(k, v);
      }
      v.fights++;
      if (e.defeat) v.defeats++;
      v.hpLost += e.hpLost;
      v.maxHpLost = Math.max(v.maxHpLost, e.hpLost);
      v.turns += e.turns;
    }
  }
  const deadliestEncounters: EncounterWallStat[] = [...encMap.values()]
    .filter((v) => v.fights >= 20)
    .map((v) => ({
      act: v.act,
      roomType: v.roomType,
      foesKey: v.foesKey,
      fights: v.fights,
      defeats: v.defeats,
      defeatRate: v.defeats / v.fights,
      avgHpLost: v.hpLost / v.fights,
      maxHpLost: v.maxHpLost,
      avgTurns: v.turns / v.fights,
    }))
    .sort((a, b) => b.defeatRate - a.defeatRate || b.avgHpLost - a.avgHpLost);

  return {
    totalRuns: runs.length,
    totalBattles,
    totalTurns,
    guardFailures,
    overallWinRate: runs.length > 0 ? totalWins / runs.length : 0,
    cohorts,
    cards,
    relics,
    deadliestEncounters,
    starterCardIds: [...starterCardIds],
  };
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const signedPct = (v: number) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`;

export function renderMarkdownReport(s: MonteCarloSummary, elapsedSec: number): string {
  const lines: string[] = [];
  lines.push(`# RuneDeck Monte Carlo Balance Report (${s.totalRuns.toLocaleString()} Runs)`);
  lines.push('');
  lines.push(
    `- **Total Expeditions**: \`${s.totalRuns.toLocaleString()}\` | **Battles**: \`${s.totalBattles.toLocaleString()}\` | **Turns**: \`${s.totalTurns.toLocaleString()}\` | **Wall Time**: \`${elapsedSec.toFixed(1)}s\` | **Guard Failures**: \`${s.guardFailures}\``
  );
  lines.push('');
  lines.push('## 1. Hero × Ascension × Policy Win Rates (95% Wilson CI)');
  lines.push('');
  lines.push('| Asc | Policy | Hero | Runs | Win Rate | 95% CI | Avg Act | Avg Turns | Avg Deck | Avg Fusions |');
  lines.push('| :--- | :--- | :--- | ---: | ---: | :---: | ---: | ---: | ---: | ---: |');
  for (const c of s.cohorts) {
    lines.push(
      `| A${c.ascension} | ${c.policy} | ${c.hero} | ${c.runs} | **${pct(c.winRate)}** | [${pct(c.ciLow)}, ${pct(c.ciHigh)}] | ${c.avgAct.toFixed(2)} | ${c.avgTurns.toFixed(1)} | ${c.avgDeckSize.toFixed(1)} | ${c.avgFusions.toFixed(2)} |`
    );
  }

  const opCards = s.cards.filter((c) => c.tag === 'OP' || c.tag === 'HIDDEN_GEM').slice(0, 15);
  const trapCards = [...s.cards].filter((c) => c.tag === 'TRAP').sort((a, b) => a.lift - b.lift).slice(0, 15);
  const deadCards = s.cards.filter((c) => c.tag === 'DEAD').sort((a, b) => b.offeredPlanner - a.offeredPlanner);

  lines.push('');
  lines.push('## 2. Top Overpowered & Hidden-Gem Cards (Stratified Win-Rate Lift)');
  lines.push('');
  lines.push('| Tag | Card | Hero | Rarity | Runs With | WR With | Baseline | ΔWR Lift | Z | Planner Pick% |');
  lines.push('| :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const c of opCards) {
    lines.push(
      `| ${c.tag} | ${c.name} (\`${c.id}\`) | ${c.hero} | ${c.rarity} | ${c.runsWith} | ${pct(c.winRateWith)} | ${pct(c.baselineWinRate)} | **${signedPct(c.lift)}** | ${c.zScore.toFixed(2)} | ${pct(c.pickRatePlanner)} |`
    );
  }

  lines.push('');
  lines.push('## 3. Weakest / Trap Cards (Negative Win-Rate Lift)');
  lines.push('');
  lines.push('| Tag | Card | Hero | Rarity | Runs With | WR With | Baseline | ΔWR Lift | Z | Planner Pick% |');
  lines.push('| :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const c of trapCards) {
    lines.push(
      `| ${c.tag} | ${c.name} (\`${c.id}\`) | ${c.hero} | ${c.rarity} | ${c.runsWith} | ${pct(c.winRateWith)} | ${pct(c.baselineWinRate)} | **${signedPct(c.lift)}** | ${c.zScore.toFixed(2)} | ${pct(c.pickRatePlanner)} |`
    );
  }

  lines.push('');
  lines.push(`## 4. Dead / Ignored Cards in Planner Policy (${deadCards.length} cards, Pick Rate < 3%)`);
  lines.push('');
  lines.push('| Card | Hero | Rarity | Offered (Planner) | Picked | Pick% | Runs With (All) | ΔWR Lift |');
  lines.push('| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: |');
  for (const c of deadCards.slice(0, 20)) {
    lines.push(
      `| ${c.name} (\`${c.id}\`) | ${c.hero} | ${c.rarity} | ${c.offeredPlanner} | ${c.pickedPlanner} | ${pct(c.pickRatePlanner)} | ${c.runsWith} | ${signedPct(c.lift)} |`
    );
  }

  const nonStarterRelics = s.relics.filter((r) => !r.isStarter && r.runsWith >= 20);
  lines.push('');
  lines.push('## 5. Relic Tier List (Top 12 & Bottom 8 Non-Starter Relics)');
  lines.push('');
  lines.push('| Tier | Relic | Rarity | Runs | WR With | Baseline | ΔWR Lift | Z |');
  lines.push('| :---: | :--- | :--- | ---: | ---: | ---: | ---: | ---: |');
  for (const r of [...nonStarterRelics.slice(0, 12), ...nonStarterRelics.slice(-8)]) {
    lines.push(
      `| **${r.tier}** | ${r.name} (\`${r.id}\`) | ${r.rarity} | ${r.runsWith} | ${pct(r.winRateWith)} | ${pct(r.baselineWinRate)} | ${signedPct(r.lift)} | ${r.zScore.toFixed(2)} |`
    );
  }

  lines.push('');
  lines.push('## 6. Deadliest Encounters (Top 15 Difficulty Walls)');
  lines.push('');
  lines.push('| Act | Room | Encounter | Fights | Defeat Rate | Avg HP Lost | Max HP Lost | Avg Turns |');
  lines.push('| :---: | :--- | :--- | ---: | ---: | ---: | ---: | ---: |');
  for (const e of s.deadliestEncounters.slice(0, 15)) {
    lines.push(
      `| Act ${e.act} | ${e.roomType} | \`${e.foesKey}\` | ${e.fights} | **${pct(e.defeatRate)}** | ${e.avgHpLost.toFixed(1)} | ${e.maxHpLost} | ${e.avgTurns.toFixed(1)} |`
    );
  }

  return lines.join('\n') + '\n';
}

export function renderHtmlReport(s: MonteCarloSummary, elapsedSec: number): string {
  const esc = (v: string) =>
    v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const cohortRows = s.cohorts
    .map(
      (c) => `<tr>
        <td>A${c.ascension}</td>
        <td><span class="pill ${c.policy}">${c.policy}</span></td>
        <td class="mono">${esc(c.hero)}</td>
        <td class="num">${c.runs}</td>
        <td class="num bold">${pct(c.winRate)}</td>
        <td class="num muted">[${pct(c.ciLow)}, ${pct(c.ciHigh)}]</td>
        <td class="num">${c.avgAct.toFixed(2)}</td>
        <td class="num">${c.avgTurns.toFixed(1)}</td>
        <td class="num">${c.avgDeckSize.toFixed(1)}</td>
      </tr>`
    )
    .join('');

  const topCards = s.cards
    .filter((c) => c.runsWith >= 25 || c.tag === 'DEAD')
    .slice(0, 25)
    .map(
      (c) => `<tr>
        <td><span class="pill tag-${c.tag.toLowerCase()}">${c.tag}</span></td>
        <td>${esc(c.name)} <span class="mono muted">${esc(c.id)}</span></td>
        <td class="mono">${esc(c.hero)}</td>
        <td class="num">${c.runsWith}</td>
        <td class="num">${pct(c.winRateWith)}</td>
        <td class="num ${c.lift >= 0 ? 'pos' : 'neg'} bold">${signedPct(c.lift)}</td>
        <td class="num">${c.zScore.toFixed(2)}</td>
        <td class="num">${pct(c.pickRatePlanner)}</td>
      </tr>`
    )
    .join('');

  const bottomCards = [...s.cards]
    .filter((c) => c.runsWith >= 25)
    .sort((a, b) => a.lift - b.lift)
    .slice(0, 15)
    .map(
      (c) => `<tr>
        <td><span class="pill tag-${c.tag.toLowerCase()}">${c.tag}</span></td>
        <td>${esc(c.name)} <span class="mono muted">${esc(c.id)}</span></td>
        <td class="mono">${esc(c.hero)}</td>
        <td class="num">${c.runsWith}</td>
        <td class="num">${pct(c.winRateWith)}</td>
        <td class="num neg bold">${signedPct(c.lift)}</td>
        <td class="num">${c.zScore.toFixed(2)}</td>
        <td class="num">${pct(c.pickRatePlanner)}</td>
      </tr>`
    )
    .join('');

  const relicRows = s.relics
    .filter((r) => !r.isStarter && r.runsWith >= 20)
    .slice(0, 20)
    .map(
      (r) => `<tr>
        <td><span class="pill tier-${r.tier.toLowerCase()}">${r.tier}</span></td>
        <td>${esc(r.name)} <span class="mono muted">${esc(r.id)}</span></td>
        <td>${esc(r.rarity)}</td>
        <td class="num">${r.runsWith}</td>
        <td class="num">${pct(r.winRateWith)}</td>
        <td class="num ${r.lift >= 0 ? 'pos' : 'neg'} bold">${signedPct(r.lift)}</td>
        <td class="num">${r.zScore.toFixed(2)}</td>
      </tr>`
    )
    .join('');

  const encRows = s.deadliestEncounters
    .slice(0, 15)
    .map(
      (e) => `<tr>
        <td>Act ${e.act}</td>
        <td>${esc(e.roomType)}</td>
        <td class="mono">${esc(e.foesKey)}</td>
        <td class="num">${e.fights}</td>
        <td class="num neg bold">${pct(e.defeatRate)}</td>
        <td class="num">${e.avgHpLost.toFixed(1)}</td>
        <td class="num">${e.maxHpLost}</td>
        <td class="num">${e.avgTurns.toFixed(1)}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>RuneDeck Monte Carlo Balance Report (${s.totalRuns.toLocaleString()} Runs)</title>
<style>
  body { margin:0; padding:32px; background:#090c12; color:#e6edf3; font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC",sans-serif; }
  .wrap { max-width:1200px; margin:0 auto; }
  h1 { font-size:22px; margin:0 0 6px; }
  h2 { font-size:15px; margin:28px 0 10px; color:#93c5fd; }
  .sub { color:#94a3b8; font-size:13px; margin-bottom:20px; }
  .kpis { display:grid; grid-template-columns:repeat(5,1fr); gap:12px; margin-bottom:24px; }
  .kpi { background:#111622; border:1px solid #1e293b; border-radius:12px; padding:14px; }
  .kpi .lbl { color:#94a3b8; font-size:11px; }
  .kpi .val { font-size:22px; font-weight:700; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; margin-top:4px; }
  table { width:100%; border-collapse:collapse; background:#0f141f; border:1px solid #1e293b; border-radius:10px; overflow:hidden; font-size:12px; }
  th { background:#151c2c; color:#94a3b8; text-align:left; padding:9px 12px; font-weight:600; }
  td { padding:8px 12px; border-top:1px solid #1a2335; }
  .num { text-align:right; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-variant-numeric:tabular-nums; }
  .mono { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:11px; }
  .muted { color:#64748b; }
  .bold { font-weight:700; }
  .pos { color:#34d399; }
  .neg { color:#fb7185; }
  .pill { display:inline-block; padding:2px 7px; border-radius:6px; font-size:10px; font-weight:700; font-family:ui-monospace,monospace; }
  .planner { background:#0ea5e922; color:#7dd3fc; }
  .explore { background:#a855f722; color:#d8b4fe; }
  .tag-op { background:#f59e0b22; color:#fcd34d; }
  .tag-hidden_gem { background:#10b98122; color:#6ee7b7; }
  .tag-trap { background:#f43f5e22; color:#fda4af; }
  .tag-dead { background:#64748b33; color:#cbd5e1; }
  .tag-balanced { background:#1e293b; color:#94a3b8; }
  .tier-s { background:#f59e0b33; color:#fde047; }
  .tier-a { background:#10b98122; color:#6ee7b7; }
  .tier-b { background:#0ea5e922; color:#7dd3fc; }
  .tier-c { background:#64748b33; color:#cbd5e1; }
  .tier-d { background:#f43f5e22; color:#fda4af; }
</style>
</head>
<body>
<div class="wrap">
  <h1>RuneDeck · Monte Carlo Balance Telemetry</h1>
  <div class="sub">Stratified against Hero × Ascension × Draft Policy baselines (Planner vs ε-greedy Explore) · Computed in ${elapsedSec.toFixed(1)}s</div>
  <div class="kpis">
    <div class="kpi"><div class="lbl">总模拟局数</div><div class="val">${s.totalRuns.toLocaleString()}</div></div>
    <div class="kpi"><div class="lbl">总战斗场次</div><div class="val">${s.totalBattles.toLocaleString()}</div></div>
    <div class="kpi"><div class="lbl">总回合数</div><div class="val">${s.totalTurns.toLocaleString()}</div></div>
    <div class="kpi"><div class="lbl">综合胜率</div><div class="val">${pct(s.overallWinRate)}</div></div>
    <div class="kpi"><div class="lbl">引擎异常 / 死循环</div><div class="val ${s.guardFailures === 0 ? 'pos' : 'neg'}">${s.guardFailures}</div></div>
  </div>
  <h2>1. 职业 × 进阶 × 抓牌策略胜率矩阵（95% Wilson CI）</h2>
  <table><thead><tr><th>进阶</th><th>策略</th><th>职业</th><th class="num">局数</th><th class="num">胜率</th><th class="num">95% CI</th><th class="num">平均幕数</th><th class="num">平均回合</th><th class="num">终局牌库</th></tr></thead><tbody>${cohortRows}</tbody></table>

  <h2>2. 高胜率增益卡牌 Top 25（OP / Hidden Gem）</h2>
  <table><thead><tr><th>标签</th><th>卡牌</th><th>职业</th><th class="num">持有局数</th><th class="num">持有胜率</th><th class="num">ΔWR 增益</th><th class="num">Z-score</th><th class="num">Planner 抓率</th></tr></thead><tbody>${topCards}</tbody></table>

  <h2>3. 负增益 / 陷阱卡牌 Bottom 15</h2>
  <table><thead><tr><th>标签</th><th>卡牌</th><th>职业</th><th class="num">持有局数</th><th class="num">持有胜率</th><th class="num">ΔWR 增益</th><th class="num">Z-score</th><th class="num">Planner 抓率</th></tr></thead><tbody>${bottomCards}</tbody></table>

  <h2>4. 非初始遗物强度榜 Top 20</h2>
  <table><thead><tr><th>Tier</th><th>遗物</th><th>稀有度</th><th class="num">持有局数</th><th class="num">持有胜率</th><th class="num">ΔWR 增益</th><th class="num">Z-score</th></tr></thead><tbody>${relicRows}</tbody></table>

  <h2>5. 最致命遭遇战 Top 15（难度陡坡雷达）</h2>
  <table><thead><tr><th>幕</th><th>房间</th><th>敌方组合</th><th class="num">总场次</th><th class="num">玩家败率</th><th class="num">场均掉血</th><th class="num">单场最大掉血</th><th class="num">平均回合</th></tr></thead><tbody>${encRows}</tbody></table>
</div>
</body>
</html>`;
}
