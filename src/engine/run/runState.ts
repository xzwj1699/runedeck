import { fuseDeck, imprintDeck } from '../cards/fusion';
import { copyCard, type Card, type HeroId, type SigilId } from '../cards/types';
import { starterDeck } from '../cards/vanguard';
import { galleryTiles } from '../combat/gallery';
import { createCombat, getHero, type CombatState } from '../combat/state';
import { makeStarterEnemies } from '../combat/starterEnemies';
import { PRNG } from '../prng';
import { relicPool, starterRelics } from '../relics/catalog';
import type { Unit } from '../types';
import { chooseEvent, events } from './events';
import { generateMap, type MapNode } from './mapGen';
import { generateShop, rewardPool, type Shop } from './shop';

export type Phase = 'map' | 'combat' | 'reward' | 'event' | 'shop' | 'campfire' | 'forge' | 'treasure' | 'victory' | 'defeat';
export interface Reward { gold: number; cards: Card[]; relic?: string }
export interface RunState {
  version: 1;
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
  map: MapNode[];
  visited: string[];
  nodeId: string | null;
  combat?: CombatState;
  reward?: Reward;
  eventId?: string;
  shop?: Shop;
  forgeUsed?: { fusion: boolean; imprint: boolean };
}

export function createRun(seed: number): RunState {
  const hero = 'vanguard';
  return {
    version: 1, seed: seed >>> 0, rng: new PRNG(seed).getState(), act: 1, hero,
    hp: 64, maxHp: 64, gold: 65, phase: 'map', deck: starterDeck(), relics: [starterRelics[hero]],
    map: generateMap(seed, 1), visited: [], nodeId: null,
  };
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

function startBattle(run: RunState, node: MapNode, rng: PRNG): void {
  const hero: Unit = { id: 'hero', kind: 'hero', templateId: run.hero, name: { zh: '阵纹剑士', en: 'Vanguard' },
    pos: { x: 1, y: 1 }, hp: run.hp, maxHp: run.maxHp, block: 0 };
  const count = node.type === 'battle' ? 1 + Number(node.row >= 4) : 3;
  const enemies = rng.shuffle(makeStarterEnemies()).slice(0, count);
  for (const enemy of enemies) {
    enemy.maxHp += (run.act - 1) * 3;
    enemy.hp = enemy.maxHp;
  }
  if (node.type === 'boss') {
    enemies[0].boss = true;
    enemies[0].maxHp += 20 * run.act;
    enemies[0].hp = enemies[0].maxHp;
  }
  run.combat = createCombat(rng.nextU32(), { hero, deck: run.deck, enemies, tiles: galleryTiles, relics: run.relics });
  run.phase = 'combat';
}

export function enterRoom(run: RunState, id: string): boolean {
  const node = availableNodes(run).find(candidate => candidate.id === id);
  if (!node) return false;
  const rng = new PRNG(run.rng);
  run.nodeId = node.id;
  run.visited.push(node.id);
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') startBattle(run, node, rng);
  else {
    run.phase = node.type;
    if (node.type === 'event') run.eventId = rng.pick(events).id;
    if (node.type === 'shop') run.shop = generateShop(rng, run.hero, run.relics);
    if (node.type === 'forge') run.forgeUsed = { fusion: false, imprint: false };
    if (node.type === 'treasure') run.reward = { gold: 18 + rng.nextInt(9), cards: [], relic: roomRelic(rng, run, 'common') };
  }
  run.rng = rng.getState();
  return true;
}

export function finishBattle(run: RunState): boolean {
  const battle = run.combat;
  if (run.phase !== 'combat' || !battle || battle.outcome === 'active') return false;
  run.hp = getHero(battle).hp;
  delete run.combat;
  if (battle.outcome === 'defeat') { run.phase = 'defeat'; return true; }
  const rng = new PRNG(run.rng);
  const type = run.map.find(node => node.id === run.nodeId)!.type;
  const reward: Reward = {
    cards: rng.shuffle(rewardPool(run.hero)).slice(0, 3).map(copyCard),
    gold: (type === 'boss' ? 50 : type === 'elite' ? 30 : 15) + rng.nextInt(10) + (battle.bonusGold ?? 0),
  };
  if (type !== 'battle') reward.relic = roomRelic(rng, run, type === 'boss' ? 'boss' : 'rare');
  run.rng = rng.getState();
  run.reward = reward;
  run.phase = 'reward';
  return true;
}

function collectReward(run: RunState, reward: Reward): void {
  run.gold += reward.gold;
  if (reward.relic && !run.relics.includes(reward.relic)) run.relics.push(reward.relic);
  delete run.reward;
}

export function takeReward(run: RunState, index: number | null): boolean {
  const reward = run.reward;
  if (run.phase !== 'reward' || !reward || (index !== null && (!Number.isInteger(index) || !reward.cards[index]))) return false;
  if (index !== null) run.deck.push(copyCard(reward.cards[index]));
  collectReward(run, reward);
  run.phase = 'map';
  if (run.map.find(node => node.id === run.nodeId)?.type === 'boss') {
    if (run.act === 3) run.phase = 'victory';
    else {
      run.act++;
      run.map = generateMap(run.seed, run.act);
      run.nodeId = null;
      run.hp = Math.min(run.maxHp, run.hp + Math.ceil(run.maxHp / 4));
    }
  }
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

export function rest(run: RunState): boolean {
  if (run.phase !== 'campfire') return false;
  run.hp = Math.min(run.maxHp, run.hp + Math.ceil(run.maxHp * 0.3));
  return leaveRoom(run);
}

export function upgrade(run: RunState, index: number): boolean {
  const original = run.deck[index];
  if (run.phase !== 'campfire' || !original || original.upgraded || original.type === 'status' || original.type === 'curse') return false;
  const card = copyCard(original);
  card.upgraded = true;
  card.name = { zh: card.name.zh + '＋', en: card.name.en + '+' };
  if (card.cost > 0) card.cost--;
  else {
    card.effects.push({ kind: 'BLOCK', amount: 3 });
    card.description.zh += ' 获得 3 点格挡。';
    card.description.en += ' Gain 3 Block.';
  }
  run.deck[index] = card;
  return leaveRoom(run);
}

export function forgeFuse(run: RunState, a: number, b: number): boolean {
  if (run.phase !== 'campfire' && (run.phase !== 'forge' || !run.forgeUsed || run.forgeUsed.fusion)) return false;
  if (!fuseDeck(run.deck, a, b)) return false;
  if (run.forgeUsed) run.forgeUsed.fusion = true;
  else leaveRoom(run);
  return true;
}

export function forgeImprint(run: RunState, index: number, sigil: SigilId): boolean {
  if (run.phase !== 'forge' || !run.forgeUsed || run.forgeUsed.imprint || !imprintDeck(run.deck, index, sigil)) return false;
  run.forgeUsed.imprint = true;
  return true;
}
