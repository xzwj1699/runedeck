import { pulseConstructs, summonConstruct } from './constructs';
import { detonateConstruct } from './constructImpact';
import { intentTiles } from './enemies/intentGeometry';
import { executeIntent, resolveAffixes } from './enemies/intents';
export { executeIntent } from './enemies/intents';
import { processRelicEvents, triggerRelics } from '../relics/hooks';
import { cells, legalCardTargets, manhattan } from '../cards/range';
import { adaptCatalyst } from '../cards/fusion';
import { dealCardAttack, runSigils, type SigilContext } from '../cards/sigils';
import type { Card, EffectStep, RangeSpec, TargetRule } from '../cards/types';
import { attackAmount, blockAmount, moveSurcharge, neighbors, paintTile, turnEndTerrain, turnStartTerrain } from '../elements';
import { damage, inBounds, moveUnit, pull, push, samePos, swap, toward, unitAt } from '../grid';
import type { Pos, Unit } from '../types';
import { drawCards, getHero, refreshOutcome, startTurn, type CombatState } from './state';

export function cardEnergyCost(state: CombatState, card: Card): number {
  const minimum = card.cost + (card.effects.some(effect => effect.kind === 'MOVE') ? moveSurcharge(getHero(state)) : 0);
  return card.xCost ? Math.max(minimum, state.energy) : minimum;
}

export function validTargets(state: CombatState, handIndex: number): Pos[] {
  const card = state.hand[handIndex];
  if (!card || state.outcome !== 'active' || state.energy < cardEnergyCost(state, card)) return [];
  return legalCardTargets(state,getHero(state),card);
}

interface EffectContext extends SigilContext {
  geometry: RangeSpec;
  scale: number;
  spent: number;
}

function attack(context: EffectContext, victim: Unit, base: number): void {
  if (victim.hp <= 0) return;
  const power = attackAmount(context.state, context.hero, base) * context.scale;
  const rear = (context.geometry.range === 'MELEE' || context.geometry.range === 'REACH_2') &&
    victim.kind === 'enemy' && context.hero.pos.x > victim.pos.x;
  const amount = Math.floor(power * (rear ? 1.3 : 1));
  if (rear) context.state.log.push({ kind:'backstab', unitId:context.hero.id, targetId:victim.id, to:{...victim.pos}, amount });
  dealCardAttack(context, victim, amount);
}

type EffectHandler = (context: EffectContext, step: EffectStep) => void;
const effects: Record<EffectStep['kind'], EffectHandler> = {
  GAIN_STEP: ({ state }, effect) => { state.freeSteps += effect.amount; },
  SUMMON: ({ state, pos }, effect) => { if (effect.construct) summonConstruct(state, pos, effect.construct, effect.amount); },
  OVERCHARGE: ({ target }, effect) => {
    if (target?.kind === 'construct' && target.hp > 0) target.charge = (target.charge ?? 0) + effect.amount;
  },
  DETONATE_CONSTRUCTS: ({ state }, effect) => {
    for (const unit of state.units) {
      if (unit.kind === 'construct' && unit.hp > 0) detonateConstruct(state, unit, effect.amount);
    }
  },
  SET_TILE: ({ state, pos }, effect) => {
    if (!effect.tile) return;
    const area = effect.shape === 'row' ? cells.filter(p => p.y === pos.y) :
      effect.shape === 'cross' ? [pos, ...neighbors(pos)] : [pos];
    for (const tile of area) paintTile(state, tile, effect.tile);
  },
  DAMAGE: (ctx, effect) => { if (ctx.target) attack(ctx, ctx.target, effect.amount); },
  BLOCK_SLAM: (ctx, effect) => { if (ctx.target) attack(ctx, ctx.target, ctx.hero.block + effect.amount); },
  ROW_DAMAGE: (ctx, effect) => {
    for (const unit of ctx.state.units) {
      if (unit.kind !== 'enemy' || unit.hp <= 0) continue;
      const hit = ctx.geometry.range === 'AROUND_HERO' ? manhattan(unit.pos,ctx.hero.pos) === 1 :
        ctx.geometry.range === 'HERO_ROW' && !ctx.geometry.linePierce ? unit === ctx.target : unit.pos.y === ctx.pos.y;
      if (hit) attack(ctx, unit, effect.amount);
    }
  },
  COUNTER: ({ state }, effect) => { state.counter = (state.counter ?? 0) + effect.amount; },
  BLOCK: ({ state, hero, scale }, effect) => {
    const amount = Math.floor(blockAmount(state, hero, effect.amount) * scale);
    hero.block += amount;
    state.log.push({ kind: 'block', unitId: hero.id, amount });
  },
  MOVE: ({ state, hero, pos }) => { moveUnit(state, hero, pos); },
  PUSH: ({ state, hero, target, card }, effect) => {
    if (target) push(state, target, toward(hero.pos, target.pos), effect.amount + Number(card.sigils.includes('FORCE')), effect.domino);
  },
  PULL: ({ state, hero, target }, effect) => { if (target) pull(state, target, hero.pos, effect.amount); },
  SWAP: ({ state, hero, target }) => { if (target) swap(state, hero, target); },
  GAIN_ENERGY: ({ state }, effect) => { state.energy += effect.amount; },
  DRAW: ({ state }, effect) => { drawCards(state, effect.amount); },
};

function resolveEffects(context: EffectContext, logStart: number): void {
  let catalyst: EffectContext | undefined;
  let catalystRule: TargetRule | undefined;
  for (const step of context.card.effects) {
    if (step.perEnergy && context.spent === 0) continue;
    const effect = step.perEnergy ? { ...step, amount: step.amount * context.spent } : step;
    if (!effect.targeting) {
      effects[effect.kind](context, effect);
      continue;
    }
    if (effect.targeting !== catalystRule) {
      catalystRule = effect.targeting;
      const geometry: RangeSpec = {range:effect.range ?? context.card.range, lob:effect.lob, linePierce:effect.linePierce};
      const lock = catalystRule === context.card.targeting && context.target &&
        (catalystRule === 'ANY_ENEMY' || catalystRule === 'ANY_CONSTRUCT');
      if (lock && context.target && context.target.hp <= 0) {
        catalyst = { ...context, geometry };
      } else {
        const origin = lock && context.target ? context.target.pos : context.pos;
        const pos = adaptCatalyst(context.state, context.hero, origin, catalystRule, geometry);
        catalyst = pos ? { ...context, geometry, pos: { ...pos }, target: unitAt(context.state, pos) } : undefined;
      }
    }
    if (catalyst) effects[effect.kind](catalyst, effect);
  }
  runSigils(context, 'resolve', logStart);
}

export function playCard(state: CombatState, handIndex: number, pos: Pos): boolean {
  if (!inBounds(pos) || !validTargets(state, handIndex).some(target => samePos(target, pos))) return false;
  const [card] = state.hand.splice(handIndex, 1);
  const spent = cardEnergyCost(state, card);
  const context = { spent, scale: 1, state, card, geometry:card, hero: getHero(state), target: unitAt(state, pos), pos: { ...pos } };
  state.energy -= spent;
  state.log.push({ kind: 'play', unitId: context.hero.id, detail: card.id, to: { ...pos } });
  const logStart = state.log.length;
  resolveEffects(context, logStart);
  if (card.sigils.includes('ECHO') && state.echoTurn !== state.turn) {
    state.echoTurn = state.turn;
    resolveEffects({ ...context, scale: 0.6 }, logStart);
  }
  if (card.sigils[0]) state.lastSigil = card.sigils[0];
  else delete state.lastSigil;
  resolveAffixes(state, logStart, true);
  runSigils(context, 'afterPlay', logStart);
  processRelicEvents(state, logStart);
  triggerRelics(state, 'onCardPlay', { card });
  state.discardPile.push(card);
  refreshOutcome(state);
  return true;
}

type IntentObserver = (enemy: Unit, hitHero: boolean) => void;

export function endTurn(state: CombatState, observeIntent?: IntentObserver): void {
  if (state.outcome !== 'active') return;
  const hero = getHero(state);
  const start = state.log.length;
  triggerRelics(state, 'onTurnEnd');
  pulseConstructs(state);
  for (const card of state.hand) {
    if (card.endTurnPenalty?.hp) damage(state, hero, card.endTurnPenalty.hp, true);
    if (card.endTurnPenalty?.energy) state.energyPenalty = (state.energyPenalty ?? 0) + card.endTurnPenalty.energy;
  }
  turnEndTerrain(state, hero);
  resolveAffixes(state, start);
  processRelicEvents(state, start);
  refreshOutcome(state);
  if (state.outcome !== 'active') return;
  state.discardPile.push(...state.hand.filter(card => !card.sigils.includes('RETAIN')));
  state.hand = state.hand.filter(card => card.sigils.includes('RETAIN'));
  const enemies = state.units.filter(unit => unit.kind === 'enemy' && unit.hp > 0);
  for (const enemy of enemies) enemy.block = 0;
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    const enemyStart = state.log.length;
    const blockBefore = hero.block;
    const vulnerableBefore = hero.status?.vulnerable;
    turnStartTerrain(state, enemy);
    const paintsHero = observeIntent && (enemy.intent?.kind === 'paint' || enemy.intent?.kind === 'flood') &&
      intentTiles(state, enemy).some(pos => samePos(pos, hero.pos));
    executeIntent(state, enemy);
    if (enemy.hp > 0) turnEndTerrain(state, enemy);
    resolveAffixes(state, enemyStart);
    processRelicEvents(state, enemyStart);
    if (observeIntent) {
      const hitHero = !!paintsHero || hero.block < blockBefore || hero.status?.vulnerable !== vulnerableBefore ||
        state.log.slice(enemyStart).some(e => e.unitId === hero.id && (e.kind === 'damage' || e.kind === 'move'));
      observeIntent(enemy, hitHero);
    }
    refreshOutcome(state);
    if (state.outcome !== 'active') return;
  }
  startTurn(state);
}
