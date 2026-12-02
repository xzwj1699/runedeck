import { damage, damageScale, push, toward, unitAt } from '../grid';
import { addStatus, detonatePoison, neighbors, paintTile, visitConduit } from '../elements';
import { frostRamBonus } from '../cards/pushBonus';
import { manhattan } from '../cards/range';
import type { SigilContext } from '../cards/sigils';
import type { ResonanceId } from '../cards/resonances';
import type { CombatEvent, Pos, Unit } from '../types';
import { pulseConstructs } from './constructs';
import { drawCards } from './state';

export interface ResonanceFrame {
  id: ResonanceId;
  mythic: boolean;
  multiplier: number;
  announced: boolean;
  burst: boolean;
  hits: Map<Unit, number>;
  pulled: Set<Unit>;
  row: Set<Unit>;
  element?: Pos;
}

export interface ResonantContext extends SigilContext {
  frame?: ResonanceFrame;
}

export function beginResonance(ctx: SigilContext): ResonanceFrame | undefined {
  if (!ctx.card.resonance) return;
  return { id: ctx.card.resonance, mythic: !!ctx.card.mythic, multiplier: ctx.state.relics.includes('resonance-fork') ? 1.35 : 1,
    announced: false, burst: false, hits: new Map(), pulled: new Set(), row: new Set() };
}

function announce(ctx: ResonantContext): void {
  const f = ctx.frame!;
  if (f.announced) return;
  ctx.state.log.push({ kind: 'resonance', detail: f.id, unitId: ctx.hero.id, to: { ...ctx.pos } });
  f.announced = true;
}

function impactBonus(ctx: ResonantContext, collisions: CombatEvent[], fraction: number): void {
  const extra = ctx.frame!.multiplier - 1;
  if (extra <= 0) return;
  for (const collision of collisions) {
    // The visible collision already includes Glass Cannon. damage() applies it to this bonus hit.
    const base = (collision.amount ?? 0) / damageScale(ctx.state);
    const amount = Math.floor(base * fraction * extra + 1e-9);
    for (const unit of ctx.state.units) {
      if (unit.id === collision.unitId || unit.id === collision.targetId) damage(ctx.state, unit, amount);
    }
  }
}

export function resonantPush(ctx: ResonantContext, unit: Unit, distance: number, domino = false, extraPush = false): void {
  const { frame: f, state, hero } = ctx;
  if (f?.id === 'frost-ram') {
    announce(ctx);
    addStatus(unit, 'chill', f.mythic ? 2 : 1);
    distance+=frostRamBonus(f.id,f.mythic);
  }
  const start = state.log.length;
  push(state, unit, toward(hero.pos, unit.pos), distance, domino);
  if (!f) return;
  const collisions = state.log.slice(start).filter(e => e.kind === 'collision');
  if (f.id === 'frost-ram') impactBonus(ctx, collisions, 0.5);
  if (extraPush) impactBonus(ctx, collisions, 1);
  if (f.id !== 'ember-impact' || f.burst || !collisions.length) return;
  f.burst = true;
  announce(ctx);
  const landing = collisions[0].from ?? collisions[0].to!;
  const cross = [landing, ...neighbors(landing)];
  const victims = state.units.filter(u => u.kind === 'enemy' && u.hp > 0 && manhattan(landing,u.pos) <= 1);
  for (const p of cross) paintTile(state, p, 'FIRE');
  for (const victim of victims) damage(state, victim, Math.floor((f.mythic ? 8 : 4) * f.multiplier), false, 'fire');
}

export function afterMove(ctx: ResonantContext): void {
  if (ctx.frame?.id !== 'blink-blade') return;
  announce(ctx);
  ctx.state.landingStrike = Math.floor((ctx.frame.mythic ? 8 : 4) * ctx.frame.multiplier);
}

export function afterSummon(ctx: ResonantContext, unit: Unit | undefined): void {
  const f = ctx.frame;
  if (!f || !unit) return;
  if (f.id === 'launch-rig' && unit.hp > 0) {
    announce(ctx);
    resonantPush(ctx, unit, f.mythic ? 3 : 2, false, true);
  }
  if (f.id === 'overclock') {
    announce(ctx);
    for (let i = 0; i < (f.mythic ? 2 : 1); i++) pulseConstructs(ctx.state, f.multiplier);
  }
}

export function afterPull(ctx: ResonantContext, victim: Unit, previousDistance: number): void {
  if (ctx.frame?.id === 'hook-execution' && previousDistance > 1 && manhattan(victim.pos, ctx.hero.pos) === 1) {
    ctx.frame.pulled.add(victim);
  }
}

export function elementalContact(ctx: ResonantContext, pos: Pos): void {
  const f = ctx.frame;
  if (!f) return;
  f.element ??= { ...pos };
  if (f.id !== 'venom-flare' || f.burst) return;
  const target = unitAt(ctx.state, pos);
  if (target?.kind !== 'enemy') return;
  f.burst = true;
  announce(ctx);
  addStatus(target, 'poison', f.mythic ? 4 : 2);
  ctx.state.log.push({ kind: 'reaction', detail: 'DETONATE', to: {...pos}, unitId: target.id });
  detonatePoison(ctx.state, pos, target, f.multiplier);
}

export function resonantHit(ctx: ResonantContext, victim: Unit, power: number, scale: number, twinBonus: number): number {
  const f = ctx.frame;
  if (!f) return power;
  if (f.id === 'hook-execution') f.hits.set(victim, (f.hits.get(victim) ?? 0) + power);
  if (f.id === 'aegis-edge' && ctx.hero.block > 0) {
    announce(ctx);
    return power + Math.floor(ctx.hero.block * (f.mythic ? 0.6 : 0.3) * scale * f.multiplier);
  }
  if (f.id === 'colossus' && !f.burst) {
    f.burst = true;
    return power + Math.floor((f.mythic ? 8 : 4) * f.multiplier);
  }
  if (f.id === 'twinned' && twinBonus > 0) return power + Math.floor(twinBonus * scale * (f.multiplier - 1) + 1e-9);
  return power;
}

const finishers: Partial<Record<ResonanceId, (ctx: ResonantContext, f: ResonanceFrame) => void>> = {
  'hook-execution'(ctx, f) {
    for (const victim of f.pulled) {
      const hits = f.hits.get(victim);
      if (!hits || victim.hp <= 0) continue;
      announce(ctx);
      damage(ctx.state, victim, Math.floor(hits * (f.mythic ? 1 : 0.5) * f.multiplier), ctx.card.sigils.includes('PIERCE'));
    }
  },
  'storm-circuit'(ctx, f) {
    const origin = f.element ?? ctx.pos;
    visitConduit(ctx.state, origin, pos => {
      const victim = unitAt(ctx.state, pos);
      if (victim?.kind !== 'enemy') return;
      announce(ctx);
      victim.block = 0;
      damage(ctx.state, victim, Math.floor((f.mythic ? 4 : 2) * f.multiplier));
    });
  },
  flow(ctx, f) {
    let played = 0;
    for (let i = ctx.state.log.length - 1; i >= 0 && ctx.state.log[i].kind !== 'turn'; i--) {
      if (ctx.state.log[i].kind === 'play') played++;
    }
    if (played < 3) return;
    announce(ctx);
    ctx.state.energy += f.mythic ? 2 : 1;
  },
  'tidal-push'(ctx, f) {
    for (const victim of f.row) {
      if (victim.hp <= 0) continue;
      announce(ctx);
      resonantPush(ctx, victim, f.mythic ? 2 : 1, false, true);
    }
  },
  'shadow-step'(ctx, f) {
    announce(ctx);
    ctx.state.freeSteps += f.mythic ? 2 : 1;
  },
  twinned(ctx) { announce(ctx); },
  colossus(ctx, f) {
    announce(ctx);
    drawCards(ctx.state, f.mythic ? 2 : 1);
  },
};

export function finishResonance(ctx: ResonantContext): void {
  if (ctx.frame) finishers[ctx.frame.id]?.(ctx, ctx.frame);
}
