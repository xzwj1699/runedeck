import { leaveMovementImage } from './combat/afterimageMarks';
import { triggerCoreImpact } from './combat/constructImpact';
import { chainDisplaced } from './combat/bosses/chain';
import { chronoForcedLanding } from './combat/bosses/chrono';
import { claimRiftAnchor } from './combat/bosses/sovereign';
import { stoneCollision } from './combat/bosses/stone';
import { twinCollision } from './combat/bosses/twin';
import { damage, damageScale, inBounds, samePos, step, toward, unitAt } from './board';
import { enterTerrain, impactDamage } from './terrain';
import type { BoardState, Direction, Pos, Unit } from './types';
export * from './board';

function relocate(state: BoardState, unit: Unit, pos: Pos): void {
  const from = { ...unit.pos };
  unit.pos = { ...pos };
  state.log.push({ kind: 'move', unitId: unit.id, from, to: { ...pos } });
  chainDisplaced(state,unit,from);
}

export function moveUnit(state: BoardState, unit: Unit, pos: Pos, forced = false): boolean {
  if (unit.hp <= 0 || !inBounds(pos) || unitAt(state, pos)) return false;
  const from = unit.pos;
  if(!forced) leaveMovementImage(state,unit,from);
  relocate(state, unit, pos);
  enterTerrain(state, unit, from);
  if (forced) chronoForcedLanding(state,unit);
  claimRiftAnchor(state,unit);
  return true;
}

export function swap(state: BoardState, a: Unit, b: Unit): boolean {
  if (a === b || a.hp <= 0 || b.hp <= 0) return false;
  const origin = a.pos;
  const otherOrigin = b.pos;
  leaveMovementImage(state,a,origin);
  leaveMovementImage(state,b,otherOrigin);
  relocate(state, a, otherOrigin);
  relocate(state, b, origin);
  enterTerrain(state, a, origin);
  enterTerrain(state, b, otherOrigin);
  chronoForcedLanding(state,a);
  chronoForcedLanding(state,b);
  claimRiftAnchor(state,a);
  claimRiftAnchor(state,b);
  return true;
}

export function push(state: BoardState, unit: Unit, dir: Direction, distance: number, domino = false): void {
  for (let i = 0; i < distance && unit.hp > 0; i++) {
    const next = step(unit.pos, dir);
    if (!inBounds(next)) {
      const amount = impactDamage(state, unit, 4);
      state.log.push({ kind: 'collision', detail: 'wall', unitId: unit.id, amount:amount*damageScale(state), to: { ...unit.pos } });
      damage(state, unit, amount);
      return;
    }
    const obstacle = unitAt(state, next);
    if (obstacle) {
      const amount = impactDamage(state, unit, 5, obstacle);
      state.log.push({
        kind: 'collision', detail: 'unit', unitId: unit.id,
        targetId: obstacle.id, amount:amount*damageScale(state), from: { ...unit.pos }, to: next,
      });
      damage(state, unit, amount);
      damage(state, obstacle, amount);
      stoneCollision(state, unit, obstacle);
      twinCollision(state, unit, obstacle);
      triggerCoreImpact(state, unit, obstacle);
      if (domino && obstacle.hp > 0) {
        push(state, obstacle, dir, 1, true);
        moveUnit(state, unit, next, true);
      }
      return;
    }
    moveUnit(state, unit, next, true);
    if (!samePos(unit.pos, next)) return;
  }
}

export function pull(state: BoardState, unit: Unit, anchor: Pos, distance: number): void {
  for (let i = 0; i < distance && unit.hp > 0 && !samePos(unit.pos, anchor); i++) {
    const dir = toward(unit.pos, anchor);
    const next = step(unit.pos, dir);
    push(state, unit, dir, 1);
    if (!samePos(unit.pos, next)) break;
  }
}
