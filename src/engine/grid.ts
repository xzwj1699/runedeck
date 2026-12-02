import type { BoardState, Direction, Pos, Unit } from './types';

export const WIDTH = 5;
export const HEIGHT = 3;

const vectors: Record<Direction, Pos> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};

export function inBounds(pos: Pos): boolean {
  return Number.isInteger(pos.x) && Number.isInteger(pos.y) &&
    pos.x >= 0 && pos.x < WIDTH && pos.y >= 0 && pos.y < HEIGHT;
}

export function step(pos: Pos, dir: Direction): Pos {
  return { x: pos.x + vectors[dir].x, y: pos.y + vectors[dir].y };
}

export function samePos(a: Pos, b: Pos): boolean {
  return a.x === b.x && a.y === b.y;
}

export function unitAt(state: BoardState, pos: Pos): Unit | undefined {
  return state.units.find(unit => unit.hp > 0 && samePos(pos, unit.pos));
}

/** Resolve ties along the horizontal axis to keep diagonal pushes predictable. */
export function toward(from: Pos, to: Pos): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

/** The first living unit in the ray intercepts the attack, regardless of allegiance. */
export function firstInLine(state: BoardState, from: Pos, dir: Direction, range = WIDTH): Unit | undefined {
  let cursor = from;
  for (let i = 0; i < range; i++) {
    cursor = step(cursor, dir);
    if (!inBounds(cursor)) break;
    const unit = unitAt(state, cursor);
    if (unit) return unit;
  }
}

export function damage(state: BoardState, unit: Unit, amount: number, pierce = false): number {
  if (unit.hp <= 0 || !Number.isFinite(amount) || amount <= 0) return 0;
  const incoming = Math.floor(amount);
  const blocked = pierce ? 0 : Math.min(unit.block, incoming);
  const lost = Math.min(unit.hp, incoming - blocked);
  unit.block -= blocked;
  unit.hp -= lost;
  state.log.push({ kind: 'damage', unitId: unit.id, amount: lost });
  if (unit.hp === 0) state.log.push({ kind: 'death', unitId: unit.id, to: { ...unit.pos } });
  return lost;
}

function relocate(state: BoardState, unit: Unit, pos: Pos): void {
  const from = { ...unit.pos };
  unit.pos = { ...pos };
  state.log.push({ kind: 'move', unitId: unit.id, from, to: { ...pos } });
}

export function moveUnit(state: BoardState, unit: Unit, pos: Pos): boolean {
  if (unit.hp <= 0 || !inBounds(pos) || unitAt(state, pos)) return false;
  relocate(state, unit, pos);
  return true;
}

export function swap(state: BoardState, a: Unit, b: Unit): boolean {
  if (a === b || a.hp <= 0 || b.hp <= 0) return false;
  const origin = a.pos;
  relocate(state, a, b.pos);
  relocate(state, b, origin);
  return true;
}

export function push(state: BoardState, unit: Unit, dir: Direction, distance: number, domino = false): void {
  for (let i = 0; i < distance && unit.hp > 0; i++) {
    const next = step(unit.pos, dir);
    if (!inBounds(next)) {
      state.log.push({ kind: 'collision', detail: 'wall', unitId: unit.id, amount: 4, to: { ...unit.pos } });
      damage(state, unit, 4);
      return;
    }
    const obstacle = unitAt(state, next);
    if (obstacle) {
      state.log.push({
        kind: 'collision', detail: 'unit', unitId: unit.id,
        targetId: obstacle.id, amount: 5, from: { ...unit.pos }, to: next,
      });
      damage(state, unit, 5);
      damage(state, obstacle, 5);
      if (domino && obstacle.hp > 0) {
        push(state, obstacle, dir, 1, true);
        moveUnit(state, unit, next);
      }
      return;
    }
    relocate(state, unit, next);
  }
}

export function pull(state: BoardState, unit: Unit, anchor: Pos, distance: number): void {
  if (!samePos(unit.pos, anchor)) push(state, unit, toward(unit.pos, anchor), distance);
}
