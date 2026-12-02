import type { ApproachCheckpoint } from './approach';
import { beltCapacity, isCharmId, type CharmId } from '../charms/catalog';
import { captureTurnStart, type TurnStart } from './turnReset';
import { beginBossTurn, enterBossPhase, isBossPiece } from './bosses/rules';
import { processRelicEvents, triggerRelics } from '../relics/hooks';
import { starterDeck } from '../cards/vanguard';
import type { Card, SigilId } from '../cards/types';
import { PRNG } from '../prng';
import { paintTile, turnStartTerrain } from '../elements';
import type { CustomRuleId } from '../run/customRules';
import { WIDTH, HEIGHT } from '../grid';
import type { BoardState, Tile, Unit } from '../types';
import { makeStarterEnemies } from './starterEnemies';
import { prepareEnemyIntent } from './enemies/catalog';
import { prepareMinion } from './enemies/intents';

export const HAND_CAP = 9;
export const TURN_DRAW = 5;
export const handCapacity=(state:Pick<BoardState,'custom'>):number=>HAND_CAP+(state.custom?.includes('deep-hand')?2:0);

export interface CombatState extends BoardState {
  /** Immutable position captured after the current turn's draw and opening triggers. */
  belt?: CharmId[];
  charmEcho?: true;
  turnStart?: TurnStart;
  approachUndo?: ApproachCheckpoint;
  turnResetUsed?: true;
  landingStrike?: number;
  tiles: Tile[];
  relics: string[];
  relicCharges: Record<string, number>;
  rng: number;
  turn: number;
  energy: number;
  maxEnergy: number;
  maxFreeSteps: number;
  freeSteps: number;
  echoTurn?: number;
  lastSigil?: SigilId;
  counter?: number;
  energyPenalty?: number;
  outcome: 'active' | 'victory' | 'defeat';
  hand: Card[];
  drawPile: Card[];
  discardPile: Card[];
  crucibleMaterials?: Card[];
}

export interface CombatOptions {
  custom?:readonly CustomRuleId[];
  belt?: readonly CharmId[];
  maxFreeSteps?: number;
  maxEnergy?: number;
  collisionMultiplier?: number;
  relics?: readonly string[];
  tiles?: readonly Tile[];
  deck?: readonly Card[];
  hero?: Unit;
  enemies?: readonly Unit[];
}

export function getHero(state: BoardState): Unit {
  const hero = state.units.find(unit => unit.kind === 'hero');
  if (!hero) throw new Error('Combat requires a hero');
  return hero;
}

function copyUnit(unit: Unit): Unit {
  return {
    ...unit, pos: { ...unit.pos },
    ...(unit.timeRift && { timeRift: { ...unit.timeRift } }),
    ...(unit.riftAnchor && { riftAnchor: { ...unit.riftAnchor } }),
    ...(unit.circuitNode && { circuitNode: { ...unit.circuitNode } }),
    ...(unit.seals && { seals: unit.seals.map(p => ({ ...p })) }),
    ...(unit.status && { status: { ...unit.status } }),
    ...(unit.intent && { intent: { ...unit.intent } }),
  };
}

/** Cards, localized labels, and past log entries are immutable during combat. */
export type CombatPosition = Omit<CombatState, 'log' | 'turnStart' | 'turnResetUsed' | 'approachUndo'>;

export function clonePosition<T extends CombatPosition>(state: T): T {
  return {
    ...state, ...(state.custom && {custom:[...state.custom]}), ...(state.belt && {belt:[...state.belt]}), ...(state.afterimages && { afterimages: state.afterimages.map(p => ({...p})) }),
    relics: [...state.relics], relicCharges: { ...state.relicCharges }, tiles: [...state.tiles], units: state.units.map(copyUnit),
    ...(state.crucibleMaterials && { crucibleMaterials: [...state.crucibleMaterials] }),
    hand: [...state.hand], drawPile: [...state.drawPile], discardPile: [...state.discardPile],
  };
}

export function cloneCombat(state: CombatState): CombatState {
  // A checkpoint is immutable, so speculative actions only copy the live position.
  const clone = clonePosition(state);
  clone.log = [...state.log];
  return clone;
}

export function drawCards(state: CombatState, count: number): number {
  let drawn = 0;
  while (drawn < count && state.hand.length < handCapacity(state)) {
    if (!state.drawPile.length) {
      if (!state.discardPile.length) break;
      // A physical card can re-enter the draw pile once per turn. This closes free
      // draw/energy cycles while allowing duplicate deck copies and ordinary reshuffles.
      const recyclable = state.discardPile.filter(card => card.recycledTurn !== state.turn);
      if (!recyclable.length) break;
      state.discardPile = state.discardPile.filter(card => card.recycledTurn === state.turn);
      const rng = new PRNG(state.rng);
      state.drawPile = rng.shuffle(recyclable.map(card => ({ ...card, recycledTurn: state.turn })));
      state.rng = rng.getState();
    }
    const card = state.drawPile.pop();
    if (!card) break;
    state.hand.push(card);
    drawn++;
  }
  if (drawn) state.log.push({ kind: 'draw', amount: drawn });
  return drawn;
}

/** These pieces disappear with their owner. A summoned Rift Minion fights on as an enemy. */
export function isEnemyMechanism(unit:Unit):boolean {
  return unit.templateId==='rock-pillar' || unit.templateId==='sigil-mirror' || isBossPiece(unit);
}

export function refreshOutcome(state: CombatState): void {
  const hero = getHero(state);
  for (const unit of state.units) {
    if (!unit.hp) continue;
    if (unit.ownerId && isEnemyMechanism(unit) &&
      !state.units.some(owner => owner.id === unit.ownerId && owner.hp > 0)) {
      unit.hp = 0;
      state.log.push({ kind: 'vanish', unitId: unit.id, detail: 'owner-defeated' });
    }
    if (unit.boss && (unit.phase ?? 1) === 1 && unit.hp * 2 <= unit.maxHp) {
      unit.phase = 2;
      state.log.push({ kind: 'phase', unitId: unit.id, amount: 2, to: { ...unit.pos } });
      enterBossPhase(state,unit);
      prepareEnemyIntent(unit, hero, Math.max(1, state.turn));
    }
  }
  if (hero.hp <= 0) state.outcome = 'defeat';
  else if (!state.units.some(unit => unit.kind === 'enemy' && unit.hp > 0)) state.outcome = 'victory';
}

export function startTurn(state: CombatState, checkpoint = true): void {
  const hero = getHero(state);
  delete state.turnStart;
  delete state.approachUndo;
  state.turn++;
  delete state.starPowerTurn;
  state.freeSteps = state.maxFreeSteps;
  hero.block = 0;
  state.energy = Math.max(0, state.maxEnergy - (state.energyPenalty ?? 0));
  delete state.energyPenalty;
  delete state.counter;
  state.log.push({ kind: 'turn', amount: state.turn });
  if(state.custom?.includes('battle-ward')) {
    hero.block+=3;
    state.log.push({kind:'block',unitId:hero.id,amount:3,detail:'battle-ward'});
  }
  if(state.custom?.includes('wild-tiles')) {
    const rng=new PRNG(state.rng), index=rng.nextInt(state.tiles.length);
    const elements=(['FIRE','FROST','SHOCK','POISON'] as const).filter(tile=>tile!==state.tiles[index]);
    const element=rng.pick(elements);
    state.rng=rng.getState();
    paintTile(state,{x:index%WIDTH,y:Math.floor(index/WIDTH)},element);
  }
  turnStartTerrain(state, hero);
  for (const unit of state.units) {
    if (unit.kind === 'construct' && unit.hp > 0) turnStartTerrain(state, unit);
  }
  refreshOutcome(state);
  if (state.outcome !== 'active') return;
  for (const unit of state.units) {
    if (unit.kind === 'enemy' && unit.hp > 0 && !prepareMinion(unit, hero)) prepareEnemyIntent(unit, hero, state.turn);
  }
  for (const unit of state.units) if (unit.hp > 0 && unit.boss) beginBossTurn(state,unit);
  const innateCount = state.turn === 1 ? state.drawPile.filter(card => card.sigils.includes('INNATE')).length : 0;
  drawCards(state, Math.max(TURN_DRAW + (state.custom?.includes('deep-hand')?2:0), innateCount));
  const start = state.log.length;
  if (state.turn === 1) triggerRelics(state, 'onCombatStart');
  triggerRelics(state, 'onTurnStart');
  processRelicEvents(state, start);
  if (checkpoint) captureTurnStart(state);
}

export function createCombat(seed = 1, options: CombatOptions = {}): CombatState {
  if (options.belt && (options.belt.length>beltCapacity(options.relics) || !options.belt.every(isCharmId)))
    throw new RangeError('Invalid combat charm belt');
  const rng = new PRNG(seed);
  const shuffled = rng.shuffle([...(options.deck ?? starterDeck())]);
  // The top of the draw pile is the array tail. Preserve the seeded order within each group.
  const drawPile = [...shuffled.filter(card => !card.sigils.includes('INNATE')), ...shuffled.filter(card => card.sigils.includes('INNATE'))];
  const hero: Unit = options.hero ? copyUnit(options.hero) : {
    id: 'hero', templateId: 'vanguard', kind: 'hero', name: { zh: '阵纹剑士', en: 'Vanguard' },
    pos: { x: 1, y: 1 }, hp: 64, maxHp: 64, block: 0,
  };
  if (options.tiles && options.tiles.length !== WIDTH * HEIGHT) throw new RangeError('Combat requires 15 tiles');
  const maxFreeSteps = options.maxFreeSteps ?? 1;
  if (!Number.isSafeInteger(maxFreeSteps) || maxFreeSteps < 0) throw new RangeError('Invalid free step allowance');
  const state: CombatState = {
    freeSteps: 0, maxFreeSteps,
    ...(options.custom && {custom:[...options.custom]}),
    ...(options.belt && {belt:[...options.belt]}),
    tiles: options.tiles ? [...options.tiles] : Array<Tile>(WIDTH * HEIGHT).fill('NORMAL'),
    relics: [...new Set(options.relics ?? [])], relicCharges: {},
    units: [hero, ...(options.enemies?.map(copyUnit) ?? makeStarterEnemies())], log: [],
    rng: rng.getState(), drawPile, hand: [], discardPile: [],
    ...(options.custom?.includes('heavy-impact') ? {collisionMultiplier:2} : options.collisionMultiplier && { collisionMultiplier: options.collisionMultiplier }),
    turn: 0, maxEnergy: options.custom?.includes('charged-core')?4:options.maxEnergy ?? 3, energy: 0, outcome: 'active',
  };
  refreshOutcome(state);
  if (state.outcome === 'active') startTurn(state);
  return state;
}
