import { openingFloor } from './combat/bosses/openingWard';
import { stoneDirectMultiplier } from './combat/bosses/stone';
import { twinDamageMultiplier } from './combat/bosses/twin';
import { cappedRiftLoss } from './combat/bosses/riftLaw';
import type { BoardState, CombatEvent, DamageType, Direction, Pos, Unit } from './types';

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

/** Only original encounter enemies award loot and kill triggers. Summoned bodies can be replaced indefinitely. */
export function awardsKill(unit: Unit): boolean {
  return unit.kind === 'enemy' && unit.ownerId === undefined;
}

export function isRewardedDeath(state: BoardState, event: CombatEvent): boolean {
  return event.kind === 'death' && state.units.some(unit => unit.id === event.unitId && awardsKill(unit));
}

/** Resolve ties along the horizontal axis to keep diagonal pushes predictable. */
export function toward(from: Pos, to: Pos): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

export const damageScale=(state:BoardState):number=>state.custom?.includes('glass-cannon')?2:1;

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

export function damage(state: BoardState, unit: Unit, amount: number, pierce = false, type: DamageType = 'physical', playerSource = state.playerAction, origin?: 'afterimage'): number {
  if (unit.hp <= 0 || !Number.isFinite(amount) || amount <= 0) return 0;
  const vulnerable = !pierce && (unit.status?.vulnerable ?? 0) > 0;
  const star = playerSource && state.starPowerTurn === state.turn && state.starPowerTurn !== undefined &&
    unit.kind === 'enemy' && type !== 'mechanic' ? 4 : 0;
  const shell = type === 'direct' ? stoneDirectMultiplier(state, unit) : 1;
  const incoming = Math.floor((amount + star) * damageScale(state) * shell * twinDamageMultiplier(state, unit, type) * (vulnerable ? 1.5 : 1));
  const blocked = pierce ? 0 : Math.min(unit.block, incoming);
  const unblocked = Math.min(unit.hp, incoming - blocked);
  const floor = openingFloor(state,unit);
  const available = Math.max(0,unit.hp-floor);
  if (unblocked > available) {
    state.log.push({kind:'boss',detail:'opening-ward',unitId:unit.id,amount:unblocked-available,to:{...unit.pos}});
  }
  const lost = cappedRiftLoss(state, unit, Math.min(unblocked,available));
  unit.block -= blocked;
  unit.hp -= lost;
  state.log.push({ kind: 'damage', unitId: unit.id, amount: lost });
  if (unit.hp === 0) state.log.push({ kind: 'death', unitId: unit.id, to: { ...unit.pos }, ...(origin && {detail:origin}) });
  return lost;
}

