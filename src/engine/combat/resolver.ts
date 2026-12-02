import type { Card, EffectStep, TargetRule } from '../cards/types';
import { attackAmount, blockAmount, moveSurcharge, paintTile, turnEndTerrain, turnStartTerrain } from '../elements';
import { damage, firstInLine, HEIGHT, inBounds, moveUnit, pull, push, samePos, swap, toward, unitAt, WIDTH } from '../grid';
import type { Pos, Unit } from '../types';
import { drawCards, getHero, refreshOutcome, startTurn, type CombatState } from './state';

const cells: Pos[] = Array.from({ length: WIDTH * HEIGHT }, (_, i) => ({ x: i % WIDTH, y: Math.floor(i / WIDTH) }));
type TargetFinder = (state: CombatState, hero: Unit) => Pos[];
const adjacent: TargetFinder = (_, hero) =>
  cells.filter(pos => Math.abs(pos.x - hero.pos.x) + Math.abs(pos.y - hero.pos.y) === 1);
const self: TargetFinder = (_, hero) => [hero.pos];
const targetRules: Record<TargetRule, TargetFinder> = {
  SELF: self, NONE: self, ANY_TILE: () => cells, ADJACENT: adjacent, DIRECTION: adjacent,
  EMPTY_TILE: state => cells.filter(pos => !unitAt(state, pos)),
  ANY_ENEMY: state => state.units.filter(unit => unit.kind === 'enemy' && unit.hp > 0).map(unit => unit.pos),
  ROW: state => cells.filter(pos => state.units.some(unit => unit.kind === 'enemy' && unit.hp > 0 && unit.pos.y === pos.y)),
};

export function cardEnergyCost(state: CombatState, card: Card): number {
  return card.cost + (card.effects.some(effect => effect.kind === 'MOVE') ? moveSurcharge(getHero(state)) : 0);
}

export function validTargets(state: CombatState, handIndex: number): Pos[] {
  const card = state.hand[handIndex];
  if (!card || state.outcome !== 'active' || state.energy < cardEnergyCost(state, card)) return [];
  return targetRules[card.targeting](state, getHero(state));
}

interface EffectContext {
  state: CombatState;
  hero: Unit;
  target?: Unit;
  pos: Pos;
  card: Card;
}

type EffectHandler = (context: EffectContext, step: EffectStep) => void;
const effects: Record<EffectStep['kind'], EffectHandler> = {
  SET_TILE: ({ state, pos }, effect) => { if (effect.tile) paintTile(state, pos, effect.tile); },
  DAMAGE: ({ state, hero, target }, effect) => { if (target) damage(state, target, attackAmount(state, hero, effect.amount)); },
  BLOCK_SLAM: ({ state, hero, target }, effect) => { if (target) damage(state, target, attackAmount(state, hero, hero.block + effect.amount)); },
  ROW_DAMAGE: ({ state, hero, pos }, effect) => {
    for (const unit of state.units) {
      if (unit.kind === 'enemy' && unit.pos.y === pos.y) damage(state, unit, attackAmount(state, hero, effect.amount));
    }
  },
  BLOCK: ({ state, hero }, effect) => {
    const amount = blockAmount(state, hero, effect.amount);
    hero.block += amount;
    state.log.push({ kind: 'block', unitId: hero.id, amount });
  },
  MOVE: ({ state, hero, pos }) => { moveUnit(state, hero, pos); },
  PUSH: ({ state, hero, target }, effect) => {
    if (target) push(state, target, toward(hero.pos, target.pos), effect.amount, effect.domino);
  },
  PULL: ({ state, hero, target }, effect) => { if (target) pull(state, target, hero.pos, effect.amount); },
  SWAP: ({ state, hero, target }) => { if (target) swap(state, hero, target); },
  GAIN_ENERGY: ({ state }, effect) => { state.energy += effect.amount; },
  DRAW: ({ state }, effect) => { drawCards(state, effect.amount); },
};

export function playCard(state: CombatState, handIndex: number, pos: Pos): boolean {
  if (!inBounds(pos) || !validTargets(state, handIndex).some(target => samePos(target, pos))) return false;
  const [card] = state.hand.splice(handIndex, 1);
  const context = { state, card, hero: getHero(state), target: unitAt(state, pos), pos: { ...pos } };
  state.energy -= cardEnergyCost(state, card);
  state.log.push({ kind: 'play', unitId: context.hero.id, detail: card.id, to: { ...pos } });
  for (const effect of card.effects) effects[effect.kind](context, effect);
  state.discardPile.push(card);
  refreshOutcome(state);
  return true;
}

export function executeIntent(state: CombatState, enemy: Unit): void {
  const intent = enemy.intent;
  if (!intent || !enemy.hp) return;
  state.log.push({ kind: 'intent', unitId: enemy.id, detail: intent.kind, amount: intent.amount });
  if (intent.kind === 'guard') {
    enemy.block += intent.amount;
    state.log.push({ kind: 'block', unitId: enemy.id, amount: intent.amount });
    return;
  }
  const target = firstInLine(state, enemy.pos, intent.direction, intent.range);
  if (target) damage(state, target, attackAmount(state, enemy, intent.amount));
}

export function endTurn(state: CombatState): void {
  if (state.outcome !== 'active') return;
  turnEndTerrain(state, getHero(state));
  refreshOutcome(state);
  if (state.outcome !== 'active') return;
  state.discardPile.push(...state.hand);
  state.hand = [];
  const enemies = state.units.filter(unit => unit.kind === 'enemy' && unit.hp > 0);
  for (const enemy of enemies) enemy.block = 0;
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    turnStartTerrain(state, enemy);
    executeIntent(state, enemy);
    if (enemy.hp > 0) turnEndTerrain(state, enemy);
    refreshOutcome(state);
    if (state.outcome !== 'active') return;
  }
  startTurn(state);
}
