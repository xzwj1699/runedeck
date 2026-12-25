import { emitTurnFrame, turnActor, type TurnObserver } from './turnSequence';
import { directEffect, placeAfterimage, releaseAfterimages, rewind } from './afterimage';
import { chronoCard, expireShards } from './bosses/chrono';
import { afterBossCard, checkLaser, finishBossTurn, trackLaser } from './bosses/rules';
import { pulseConstructs, summonConstruct } from './constructs';
import { chainAllowsAim, chainAllowsCrossing } from './bosses/chain';
import { afterMove, afterPull, afterSummon, beginResonance, elementalContact, finishResonance, resonantHit, resonantPush, type ResonantContext } from './resonanceEffects';
import { detonateConstruct } from './constructImpact';
import { intentTiles } from './enemies/intentGeometry';
import { executeIntent, resolveAffixes } from './enemies/intents';
export { executeIntent } from './enemies/intents';
import { processRelicEvents, triggerRelics } from '../relics/hooks';
import { cells, legalCardTargets, manhattan } from '../cards/range';
import { adaptCatalyst } from '../cards/fusion';
import { forceBonus } from '../cards/pushBonus';
import { dealCardAttack, runSigils } from '../cards/sigils';
import type { Card, EffectStep, RangeSpec, TargetRule } from '../cards/types';
import { attackAmount, blockAmount, moveSurcharge, neighbors, paintTile, turnEndTerrain, turnStartTerrain } from '../elements';
import { damage, inBounds, moveUnit, pull, samePos, swap, unitAt } from '../grid';
import type { Pos, Unit } from '../types';
import { drawCards, getHero, refreshOutcome, startTurn, type CombatState } from './state';

export function cardEnergyCost(state: CombatState, card: Card): number {
  const minimum = card.cost + (card.effects.some(effect => effect.kind === 'MOVE' || effect.kind === 'REWIND') ? moveSurcharge(getHero(state)) : 0);
  return card.xCost ? Math.max(minimum, state.energy) : minimum;
}

export function validTargets(state: CombatState, handIndex: number): Pos[] {
  const card = state.hand[handIndex];
  if (!card || state.outcome !== 'active' || state.energy < cardEnergyCost(state, card)) return [];
  const hero=getHero(state);
  const targets=legalCardTargets(state,hero,card);
  if (!state.units.some(u=>u.lockedRow!==undefined && u.hp>0)) return targets;
  const baseEffects=card.effects.filter(step=>!step.targeting);
  return targets.filter(pos=>chainAllowsAim(state,hero,pos,baseEffects));
}

interface EffectContext extends ResonantContext {
  materialTarget?: TargetRule;
  geometry: RangeSpec;
  scale: number;
  spent: number;
}

function attack(context: EffectContext, victim: Unit, base: number, twinBonus = 0): void {
  if (victim.hp <= 0) return;
  const power = attackAmount(context.state, context.hero, base) * context.scale;
  const rear = (context.geometry.range === 'MELEE' || context.geometry.range === 'REACH_2') &&
    victim.kind === 'enemy' && context.hero.pos.x > victim.pos.x;
  const amount = Math.floor(power * (rear ? 1.3 : 1));
  const landing = context.state.landingStrike ?? 0;
  if (landing) delete context.state.landingStrike;
  const strength = resonantHit(context, victim, amount, context.scale, twinBonus) + landing;
  if (rear) context.state.log.push({ kind:'backstab', unitId:context.hero.id, targetId:victim.id, to:{...victim.pos}, amount:strength });
  dealCardAttack(context, victim, strength, landing > 0);
}

type EffectHandler = (context: EffectContext, step: EffectStep) => void;
const effects: Record<EffectStep['kind'], EffectHandler> = {
  AFTERIMAGE: ({state,hero}) => placeAfterimage(state,hero.pos),
  REWIND: ctx => { if(rewind(ctx.state,ctx.hero,ctx.pos)) afterMove(ctx); },
  GAIN_STEP: ({ state }, effect) => { state.freeSteps += effect.amount; },
  SUMMON: (ctx, effect) => { if (effect.construct) afterSummon(ctx, summonConstruct(ctx.state, ctx.pos, effect.construct, effect.amount, ctx.card.id === 'glimmer-turret-card')); },
  OVERCHARGE: ({ state, hero, target }, effect) => {
    const unit =
      target?.kind === 'construct' && target.hp > 0
        ? target
        : state.units
            .filter((u) => u.kind === 'construct' && u.hp > 0)
            .sort(
              (a, b) =>
                Math.abs(a.pos.x - hero.pos.x) +
                Math.abs(a.pos.y - hero.pos.y) -
                (Math.abs(b.pos.x - hero.pos.x) + Math.abs(b.pos.y - hero.pos.y))
            )[0];
    if (unit) unit.charge = (unit.charge ?? 0) + effect.amount;
  },
  DETONATE_CONSTRUCTS: ({ state }, effect) => {
    for (const unit of state.units) {
      if (unit.kind === 'construct' && unit.hp > 0) detonateConstruct(state, unit, effect.amount);
    }
  },
  SET_TILE: (ctx, effect) => {
    const { state, pos } = ctx;
    if (!effect.tile) return;
    const area = effect.shape === 'row' ? cells.filter(p => p.y === pos.y) :
      effect.shape === 'cross' ? [pos, ...neighbors(pos)] : [pos];
    for (const tile of area) {
      elementalContact(ctx, tile);
      paintTile(state, tile, effect.tile);
    }
  },
  DAMAGE: (ctx, effect) => { if (ctx.target) attack(ctx, ctx.target, effect.amount, effect.amount - (effect.resonanceBase ?? effect.amount)); },
  BLOCK_SLAM: (ctx, effect) => { if (ctx.target) attack(ctx, ctx.target, ctx.hero.block + effect.amount, effect.amount - (effect.resonanceBase ?? effect.amount)); },
  ROW_DAMAGE: (ctx, effect) => {
    for (const unit of ctx.state.units) {
      if (unit.kind !== 'enemy' || unit.hp <= 0) continue;
      const hit = ctx.geometry.range === 'AROUND_HERO' ? manhattan(unit.pos,ctx.hero.pos) === 1 :
        ctx.geometry.range === 'HERO_ROW' && !ctx.geometry.linePierce ? unit === ctx.target : unit.pos.y === ctx.pos.y;
      if (hit) {
        if (ctx.frame?.id === 'tidal-push') ctx.frame.row.add(unit);
        attack(ctx, unit, effect.amount, effect.amount - (effect.resonanceBase ?? effect.amount));
      }
    }
  },
  COUNTER: ({ state }, effect) => { state.counter = (state.counter ?? 0) + effect.amount; },
  BLOCK: ({ state, hero, scale }, effect) => {
    const amount = Math.floor(blockAmount(state, hero, effect.amount) * scale);
    hero.block += amount;
    state.log.push({ kind: 'block', unitId: hero.id, amount });
  },
  MOVE: ctx => { if (chainAllowsCrossing(ctx.state,ctx.hero.pos,ctx.pos) && moveUnit(ctx.state, ctx.hero, ctx.pos)) afterMove(ctx); },
  PUSH: (ctx, effect) => {
    if (ctx.target) resonantPush(ctx, ctx.target, effect.amount + forceBonus(ctx.card.sigils), effect.domino);
  },
  PULL: (ctx, effect) => {
    if (!ctx.target) return;
    const previous = manhattan(ctx.target.pos, ctx.hero.pos);
    pull(ctx.state, ctx.target, ctx.hero.pos, effect.amount);
    afterPull(ctx, ctx.target, previous);
  },
  SWAP: ({ state, hero, target }) => { if (target && chainAllowsCrossing(state,hero.pos,target.pos,target)) swap(state, hero, target); },
  GAIN_ENERGY: ({ state }, effect) => { state.energy += effect.amount; },
  DRAW: ({ state }, effect) => { drawCards(state, effect.amount); },
};

function resolveEffects(context: EffectContext, logStart: number): void {
  let imageAttackAvailable=context.scale===1;
  function apply(ctx:EffectContext,effect:EffectStep) {
    const direct=directEffect(effect.kind);
    if(direct) {
      const element=ctx.card.effects.find(step => step.targeting===ctx.materialTarget && step.kind==='SET_TILE' &&
        (step.tile==='FIRE' || step.tile==='FROST'))?.tile;
      ctx.damageType=element==='FIRE'?'fire':element==='FROST'?'frost':'direct';
    }
    effects[effect.kind](ctx,effect);
    if(direct && imageAttackAvailable && (effect.kind==='ROW_DAMAGE' || ctx.target?.kind==='enemy')) {
      imageAttackAvailable=false;
      releaseAfterimages(ctx,effect);
    }
  }
  let catalyst: EffectContext | undefined;
  let catalystRule: TargetRule | undefined;
  for (const step of context.card.effects) {
    if (step.perEnergy && context.spent === 0) continue;
    const effect = step.perEnergy ? { ...step, amount: step.amount * context.spent } : step;
    if (!effect.targeting) {
      apply(context,effect);
      continue;
    }
    if (effect.targeting !== catalystRule) {
      catalystRule = effect.targeting;
      const geometry: RangeSpec = {range:effect.range ?? context.card.range, lob:effect.lob, linePierce:effect.linePierce};
      const lock = catalystRule === context.card.targeting && context.target &&
        (catalystRule === 'ANY_ENEMY' || catalystRule === 'ANY_CONSTRUCT');
      if (lock && context.target && context.target.hp <= 0) {
        catalyst = { ...context, geometry, materialTarget:catalystRule };
      } else {
        const origin = lock && context.target ? context.target.pos : context.pos;
        const catalystSteps=context.card.effects.filter(e=>e.targeting===catalystRule);
        const pos = adaptCatalyst(context.state, context.hero, origin, catalystRule, geometry,
          p=>chainAllowsAim(context.state,context.hero,p,catalystSteps));
        catalyst = pos ? { ...context, geometry, materialTarget:catalystRule, pos: { ...pos }, target: unitAt(context.state, pos) } : undefined;
      }
    }
    if (catalyst) apply(catalyst,effect);
  }
  runSigils(context.frame ? { ...context, sigilPush: unit => resonantPush(context, unit, 1) } : context, 'resolve', logStart);
}

export function playCard(state: CombatState, handIndex: number, pos: Pos): boolean {
  if (!inBounds(pos) || !validTargets(state, handIndex).some(target => samePos(target, pos))) return false;
  delete state.approachUndo;
  const laser = trackLaser(state);
  const [card] = state.hand.splice(handIndex, 1);
  const spent = cardEnergyCost(state, card);
  const context: EffectContext = { spent, scale: 1, state, card, geometry:card, hero: getHero(state), target: unitAt(state, pos), pos: { ...pos } };
  context.frame = beginResonance(context);
  state.playerAction = true;
  state.energy -= spent;
  state.log.push({ kind: 'play', unitId: context.hero.id, detail: card.id, to: { ...pos } });
  const logStart = state.log.length;
  chronoCard(state,card);
  resolveEffects(context, logStart);
  const nativeEcho=(card.sigils.includes('ECHO') || card.resonance==='colossus') && state.echoTurn!==state.turn;
  if (nativeEcho || state.charmEcho) {
    if(nativeEcho) state.echoTurn=state.turn;
    delete state.charmEcho;
    resolveEffects({ ...context, scale: 0.6 }, logStart);
  }
  finishResonance(context);
  if (card.sigils[0]) state.lastSigil = card.sigils[0];
  else delete state.lastSigil;
  resolveAffixes(state, logStart, true);
  runSigils(context, 'afterPlay', logStart);
  processRelicEvents(state, logStart);
  triggerRelics(state, 'onCardPlay', { card });
  delete state.playerAction;
  if (!card.temporary) state.discardPile.push(card);
  checkLaser(state,laser);
  afterBossCard(state);
  refreshOutcome(state);
  return true;
}

type IntentObserver = (enemy: Unit, hitHero: boolean) => void;

export function endTurn(state: CombatState, observeIntent?: IntentObserver, observeTurn?:TurnObserver): void {
  resolveEndTurn(state,observeIntent,true,observeTurn);
}

/** Simulate the enemy phase on a disposable clone without retaining another player checkpoint. */
export function forecastEndTurn(state: CombatState, observeIntent?: IntentObserver): void {
  resolveEndTurn(state,observeIntent,false);
}

function resolveEndTurn(state: CombatState, observeIntent: IntentObserver|undefined, checkpoint:boolean, observeTurn?:TurnObserver): void {
  if (state.outcome !== 'active') return;
  delete state.approachUndo;
  const hero = getHero(state);
  const start = state.log.length;
  expireShards(state);
  if (hero.hp <= 0) {
    refreshOutcome(state);
    if(observeTurn) emitTurnFrame(observeTurn,'closing',state,start);
    return;
  }
  triggerRelics(state, 'onTurnEnd');
  state.playerAction = true;
  pulseConstructs(state);
  delete state.playerAction;
  for (const card of state.hand) {
    if (card.endTurnPenalty?.hp) damage(state, hero, card.endTurnPenalty.hp, true);
    if (card.endTurnPenalty?.energy) state.energyPenalty = (state.energyPenalty ?? 0) + card.endTurnPenalty.energy;
  }
  turnEndTerrain(state, hero);
  resolveAffixes(state, start);
  processRelicEvents(state, start);
  refreshOutcome(state);
  if (state.outcome !== 'active') {
    if(observeTurn) emitTurnFrame(observeTurn,'closing',state,start);
    return;
  }
  state.discardPile.push(...state.hand.filter(card => !card.sigils.includes('RETAIN')));
  state.hand = state.hand.filter(card => card.sigils.includes('RETAIN'));
  const enemies = state.units.filter(unit => unit.kind === 'enemy' && unit.hp > 0);
  for (const enemy of enemies) enemy.block = 0;
  if(observeTurn) emitTurnFrame(observeTurn,'closing',state,start);
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    const enemyStart = state.log.length;
    const blockBefore = hero.block;
    const vulnerableBefore = hero.status?.vulnerable;
    turnStartTerrain(state, enemy);
    const paintsHero = observeIntent && (enemy.intent?.kind === 'paint' || enemy.intent?.kind === 'flood') &&
      intentTiles(state, enemy).some(pos => samePos(pos, hero.pos));
    if (enemy.hp > 0 && enemy.boss) finishBossTurn(state, enemy);
    const actor=observeTurn && turnActor(state,enemy,hero.hp>0);
    if (hero.hp > 0) executeIntent(state, enemy);
    if (enemy.hp > 0) turnEndTerrain(state, enemy);
    resolveAffixes(state, enemyStart);
    processRelicEvents(state, enemyStart);
    if (observeIntent) {
      const hitHero = !!paintsHero || hero.block < blockBefore || hero.status?.vulnerable !== vulnerableBefore ||
        state.log.slice(enemyStart).some(e => e.unitId === hero.id && (e.kind === 'damage' || e.kind === 'move'));
      observeIntent(enemy, hitHero);
    }
    refreshOutcome(state);
    if(observeTurn) emitTurnFrame(observeTurn,'enemy',state,enemyStart,actor);
    if (state.outcome !== 'active') return;
  }
  const openingStart=state.log.length;
  startTurn(state,checkpoint);
  if(observeTurn) emitTurnFrame(observeTurn,'opening',state,openingStart);
}
