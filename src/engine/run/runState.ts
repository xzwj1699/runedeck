import { actBoss } from './actBoss';
import { customizeMap, type CustomRuleId } from './customRules';
import { canUpgrade, upgradeCard } from '../cards/upgrade';
import { canElevate, elevateCard, fuseDeck, imprintDeck } from '../cards/fusion';
import { copyCard, type Card, type HeroId, type Refinement, type SigilId } from '../cards/types';
import { heroCatalog } from '../heroes';
import { createEncounter, type EncounterRank } from '../combat/enemies/encounters';
import { createCombat, getHero, isEnemyMechanism, type CombatState } from '../combat/state';
import { PRNG } from '../prng';
import { relicPool } from '../relics/catalog';
import type { Unit } from '../types';
import { dailyChallenge, difficulty, hasMutator, type DailyChallenge } from './challenges';
import { chooseEvent, events } from './events';
import { generateMap, riftKeys, type RiftKey, type MapNode } from './mapGen';
import { generateShop, rewardPool, type Shop } from './shop';
import type { CharmId } from '../charms/catalog';
import { bossBelt, charmLoot, stowCharm } from './charmLoot';

export type { RiftKey } from './mapGen';

export type Phase = 'map' | 'combat' | 'reward' | 'event' | 'shop' | 'campfire' | 'forge' | 'treasure' | 'victory' | 'defeat';
export interface Reward { gold: number; cards: Card[]; relic?: string; charm?:CharmId }
export interface DefeatedCount { enemies:number; bosses:number; partial?:true }
export interface TowerProgress { cycle:number; rooms:number; retired?:boolean; defeated?:DefeatedCount }
export interface RunState {
  version: 1;
  journalId?: number;
  ascension: number;
  daily?: DailyChallenge;
  custom?: CustomRuleId[];
  seed: number;
  rng: number;
  act: number;
  hero: HeroId;
  hp: number;
  maxHp: number;
  gold: number;
  phase: Phase;
  deck: Card[];
  relics: string[];
  belt?: CharmId[];
  map: MapNode[];
  visited: string[];
  nodeId: string | null;
  combat?: CombatState;
  reward?: Reward;
  eventId?: string;
  shop?: Shop;
  forgeUsed?: { fusion: boolean; imprint: boolean };
  mythicUsed?: boolean;
  keys?: RiftKey[];
  tower?: TowerProgress;
  defeated?: DefeatedCount;
}

export interface ChallengeOptions { ascension?: number; daily?: string }

export function createRun(seed: number, hero: HeroId = 'vanguard', options: ChallengeOptions = {}): RunState {
  const daily = options.daily === undefined ? undefined : dailyChallenge(options.daily);
  const ascension = daily ? 0 : options.ascension ?? 0;
  const settings = difficulty(ascension);
  if (daily) seed = daily.seed;
  const def = heroCatalog[hero], maxHp = def.maxHp - settings.maxHpLoss;
  const run: RunState = {
    version: 1, ascension, ...(daily && { daily }), seed: seed >>> 0, rng: new PRNG(seed).getState(), act: 1, hero,
    hp: maxHp, maxHp, gold: settings.initialGold + (hasMutator(daily, 'purse') ? 40 : 0), phase: 'map', deck: def.starterDeck(), relics: [def.starterRelic],
    map: generateMap(seed, 1), visited: [], nodeId: null, belt:[], defeated:{enemies:0,bosses:0},
  };
  if (hasMutator(daily, 'forge')) run.map[0].type = 'forge';
  if (hasMutator(daily, 'swift')) imprintDeck(run.deck, 0, 'SWIFT');
  if (hasMutator(daily, 'heirloom')) run.relics.push(new PRNG(seed ^ 0xb85f70).pick(relicPool('common', run.relics)).id);
  return run;
}

export function availableNodes(run: RunState): MapNode[] {
  if (run.phase !== 'map') return [];
  if (!run.nodeId) return run.map.filter(node => node.row === 0);
  const current = run.map.find(node => node.id === run.nodeId);
  return run.map.filter(node => current?.next.includes(node.id) && !run.visited.includes(node.id));
}

function roomRelic(rng: PRNG, run: RunState, tier: 'boss' | 'rare' | 'common'): string | undefined {
  const tierPool = relicPool(tier, run.relics);
  const pool = tierPool.length ? tierPool : relicPool(undefined, run.relics);
  return pool.length ? rng.pick(pool).id : undefined;
}

function startBattle(run: RunState, row: number, rank: EncounterRank, rng: PRNG): void {
  const hero: Unit = { id: 'hero', kind: 'hero', templateId: run.hero, name: heroCatalog[run.hero].name,
    pos: { x: 1, y: 1 }, hp: run.hp, maxHp: run.maxHp, block: 0 };
  const encounter = createEncounter(rng, run.act, row, rank, rank==='boss' ? actBoss(run) : undefined);
  const rules = difficulty(run.ascension);
  const tower=towerPressure(run.tower?.cycle??0);
  for (const enemy of encounter.enemies) {
    // Later halls contain sturdier patrols alongside the player's growing deck.
    const chapterScale = enemy.boss ? 1 : 1 + (run.act - 1) * .35;
    const scale = chapterScale * rules.hpScale * (rank === 'elite' ? rules.eliteHp : enemy.boss ? rules.bossHp : 1) *
      (1 + tower.hpPercent/100);
    enemy.maxHp = Math.ceil(enemy.maxHp * Math.round(scale * 10_000) / 10_000);
    enemy.hp = enemy.maxHp;
    const strength = rules.strength + (enemy.boss ? rules.bossStrength : (run.act - 1) * 2) + tower.strength;
    if (strength) enemy.strength = strength;
  }
  if (hasMutator(run.daily, 'conduit')) encounter.tiles.fill('SHOCK');
  const battleSeed=rng.nextU32();
  const belt=rank==='boss'?bossBelt(run,battleSeed):run.belt;
  run.combat = createCombat(battleSeed, {
    ...encounter, ...(run.custom && {custom:run.custom}), hero, deck: run.deck, relics: run.relics, ...(belt?.length && {belt}),
    maxEnergy: hasMutator(run.daily, 'surge') ? 4 : 3,
    collisionMultiplier: hasMutator(run.daily, 'impact') ? 2 : undefined,
  });
  run.phase = 'combat';
}

export function enterRoom(run: RunState, id: string): boolean {
  const node = availableNodes(run).find(candidate => candidate.id === id);
  if (!node) return false;
  const rng = new PRNG(run.rng);
  run.nodeId = node.id;
  run.visited.push(node.id);
  if(run.tower) run.tower.rooms++;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') startBattle(run, node.row, node.type, rng);
  else {
    run.phase = node.type;
    if (node.type === 'event') run.eventId = rng.pick(events).id;
    if (node.type === 'shop') {
      run.shop = generateShop(rng, run.hero, run.relics,run.custom);
      const { priceScale } = difficulty(run.ascension);
      for (const offer of run.shop.offers) offer.price = Math.ceil(offer.price * priceScale);
    }
    if (node.type === 'forge') run.forgeUsed = { fusion: false, imprint: false };
    if (node.type === 'treasure') run.reward = { gold: 18 + rng.nextInt(9), cards: [], relic: roomRelic(rng, run, 'common') };
  }
  run.rng = rng.getState();
  return true;
}

export function finishBattle(run: RunState): boolean {
  const battle = run.combat;
  if (run.phase !== 'combat' || !battle || battle.outcome === 'active') return false;
  const ledger=run.tower??run;
  // Older checkpoints have no casualty totals. Only claim a complete tally if this is the first room.
  const rooms=run.tower?.rooms??run.visited.length;
  const total=ledger.defeated??={enemies:0,bosses:0,...(rooms>1 && {partial:true})};
  const deaths=new Set(battle.log.filter(event=>event.kind==='death').map(event=>event.unitId));
  for(const unit of battle.units) if(unit.kind==='enemy' && unit.hp===0 && deaths.has(unit.id) && !isEnemyMechanism(unit)) {
    total.enemies++;
    if(unit.boss) total.bosses++;
  }
  run.hp = getHero(battle).hp;
  run.belt=[...(battle.belt??[])];
  delete run.combat;
  if (battle.outcome === 'defeat') { run.phase = 'defeat'; return true; }
  const bounty=run.custom?.includes('bounty')?12:0;
  if (run.act === 4) { run.gold+=bounty; run.phase = 'victory'; return true; }
  const rng = new PRNG(run.rng);
  const type = run.map.find(node => node.id === run.nodeId)!.type;
  const reward: Reward = {
    cards: rng.shuffle(rewardPool(run.hero,run.custom)).slice(0, 3).map(copyCard),
    gold: (type === 'boss' ? 50 : type === 'elite' ? 30 : 15) + rng.nextInt(10) + (battle.bonusGold ?? 0) -
      difficulty(run.ascension).lootPenalty + (hasMutator(run.daily, 'bounty') ? 10 : 0) + bounty,
  };
  if (type !== 'battle') reward.relic = roomRelic(rng, run, type === 'boss' ? 'boss' : 'rare');
  const stone=charmLoot(rng.getState(),type==='boss'?'boss':type==='elite'?'elite':'battle');
  if(stone) reward.charm=stone.id;
  run.rng = rng.getState();
  run.reward = reward;
  run.phase = 'reward';
  return true;
}

export function claimRewardCharm(run:RunState):boolean {
  const reward=run.reward;
  if(run.phase!=='reward' || !reward?.charm || !stowCharm(run,reward.charm))return false;
  delete reward.charm;
  return true;
}

export function discardRunCharm(run:RunState,slot:number):boolean {
  if(run.phase==='combat' || !Number.isInteger(slot) || !run.belt?.[slot]) return false;
  run.belt.splice(slot,1);
  return true;
}

function collectReward(run: RunState, reward: Reward): void {
  run.gold += reward.gold;
  if (reward.relic && !run.relics.includes(reward.relic)) run.relics.push(reward.relic);
  delete run.reward;
}

export function canClaimKey(run: RunState, key: RiftKey): boolean {
  if (run.tower || run.act > 3 || run.keys?.includes(key)) return false;
  if (key === 'gold') return run.phase === 'campfire';
  if (key === 'blue') return run.phase === 'treasure' && !!run.reward?.relic;
  return key === 'red' && run.phase === 'reward' && !!run.reward &&
    run.map.some(node => node.id === run.nodeId && node.type === 'elite');
}

export function claimKey(run: RunState, key: RiftKey): boolean {
  if (!canClaimKey(run, key)) return false;
  run.keys = [...(run.keys ?? []), key];
  if (key === 'red') return true;
  if (key === 'blue' && run.reward) delete run.reward.relic;
  return leaveRoom(run);
}

export function canEnterRift(run: RunState): boolean {
  return !run.tower && run.act === 3 && run.phase === 'reward' && !!run.reward &&
    run.map.some(node => node.id === run.nodeId && node.type === 'boss') &&
    riftKeys.every(key => run.keys?.includes(key));
}

export function takeReward(run: RunState, index: number | null, openRift = false): boolean {
  if (openRift && !canEnterRift(run)) return false;
  const reward = run.reward;
  if (run.phase !== 'reward' || !reward || (index !== null && (!Number.isInteger(index) || !reward.cards[index]))) return false;
  if (index !== null) run.deck.push(copyCard(reward.cards[index]));
  claimRewardCharm(run);
  collectReward(run, reward);
  run.phase = 'map';
  if (run.map.find(node => node.id === run.nodeId)?.type === 'boss') {
    if (run.tower && run.act===3) {
      run.tower.cycle++;
      startChapter(run,1);
    } else if (run.act >= 3 && !openRift) run.phase = 'victory';
    else startChapter(run,run.act+1);
  }
  return true;
}

function startChapter(run:RunState,act:number):void {
  run.act=act;
  run.map=generateMap(run.seed,act,run.tower?.cycle);
  customizeMap(run.map,run.custom);
  run.nodeId=null;
  run.phase='map';
  run.hp=Math.min(run.maxHp,run.hp+Math.ceil(run.maxHp*difficulty(run.ascension).actHeal));
}

export function towerFloor(run:RunState):number {
  return run.tower ? (run.tower.cycle-1)*3+run.act : 0;
}

/** Percent bonus to encounter HP, after chapter and base Ascension scaling. */
export function towerPressure(cycle:number):{hpPercent:number;strength:number} {
  return {hpPercent:30*cycle,strength:2*cycle};
}

export function canEnterTower(run:RunState):boolean {
  return !run.tower && run.phase==='victory' && (run.act===3 || run.act===4) && run.hp>0;
}

export function enterTower(run:RunState):boolean {
  if(!canEnterTower(run)) return false;
  run.tower={cycle:1,rooms:0,defeated:{enemies:0,bosses:0}};
  startChapter(run,1);
  return true;
}

export function canRetireTower(run:RunState):boolean {
  return !!run.tower && run.phase==='map';
}

export function retireTower(run:RunState):boolean {
  if(!run.tower || !canRetireTower(run)) return false;
  run.tower.retired=true;
  run.phase='victory';
  return true;
}

export function resolveEvent(run: RunState, index: number): boolean {
  if (run.phase !== 'event' || !run.eventId || !chooseEvent(run, run.eventId, index)) return false;
  delete run.eventId;
  run.phase = run.hp <= 0 ? 'defeat' : 'map';
  return true;
}

export function leaveRoom(run: RunState): boolean {
  if (!(['shop', 'campfire', 'forge', 'treasure'] as Phase[]).includes(run.phase)) return false;
  if (run.phase === 'treasure' && run.reward) collectReward(run, run.reward);
  delete run.shop;
  delete run.forgeUsed;
  run.phase = 'map';
  return true;
}

export function campHealing(run:RunState):number {
  return run.phase==='campfire' ? Math.max(0,Math.min(run.maxHp-run.hp,Math.ceil(run.maxHp*difficulty(run.ascension).restFraction))) : 0;
}

export function rest(run: RunState): boolean {
  const healing=campHealing(run);
  if (!healing) return false;
  run.hp+=healing;
  return leaveRoom(run);
}

export function upgrade(run: RunState, index: number): boolean {
  const original = run.deck[index];
  if (run.phase !== 'campfire' || !original || !canUpgrade(original)) return false;
  run.deck[index] = upgradeCard(original);
  return leaveRoom(run);
}

export function forgeFuse(run: RunState, a: number, b: number, refinement: Refinement = 'power'): boolean {
  if (run.phase !== 'campfire' && (run.phase !== 'forge' || !run.forgeUsed || run.forgeUsed.fusion)) return false;
  if (!fuseDeck(run.deck, a, b, refinement)) return false;
  if (run.forgeUsed) run.forgeUsed.fusion = true;
  else leaveRoom(run);
  return true;
}

export function forgeImprint(run: RunState, index: number, sigil: SigilId): boolean {
  if (run.phase !== 'forge' || !run.forgeUsed || run.forgeUsed.imprint || !imprintDeck(run.deck, index, sigil)) return false;
  run.forgeUsed.imprint = true;
  return true;
}

export function canForgeElevate(run: RunState, index: number): boolean {
  const card = run.deck[index];
  return run.phase === 'forge' && !!run.forgeUsed && (run.act === 2 || run.act === 3) &&
    !run.mythicUsed && Number.isInteger(index) && !!card && canElevate(card);
}

export function forgeElevate(run: RunState, index: number): boolean {
  if (!canForgeElevate(run, index)) return false;
  run.deck[index] = elevateCard(run.deck[index]);
  run.mythicUsed = true;
  return true;
}
