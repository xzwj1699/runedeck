import { twinReaction } from './combat/bosses/twin';
import { loomPaint } from './combat/bosses/loom';
import { damage, inBounds, push, samePos, toward, unitAt, WIDTH } from './grid';
import { addStatus, enterTerrain, neighbors, setTerrain, tileAt } from './terrain';
import type { BoardState, Pos, Reaction, Text, Tile, Unit } from './types';

export * from './terrain';

export const reactionNames: Record<Reaction, Text> = {
  MELT: { zh: '融化', en: 'Melt' }, SUPERCONDUCT: { zh: '超导', en: 'Superconduct' },
  DETONATE: { zh: '爆燃', en: 'Detonate' }, OVERLOAD: { zh: '过载', en: 'Overload' },
  SHATTER: { zh: '碎冰', en: 'Shatter' },
};

export type Element = 'FIRE' | 'FROST' | 'SHOCK' | 'POISON';
type PaintReaction = Exclude<Reaction, 'SHATTER'>;

const matrix: Record<Element, Partial<Record<Element, PaintReaction>>> = {
  FIRE: { FROST: 'MELT', POISON: 'DETONATE', SHOCK: 'OVERLOAD' },
  FROST: { FIRE: 'MELT', SHOCK: 'SUPERCONDUCT' },
  SHOCK: { FIRE: 'OVERLOAD', FROST: 'SUPERCONDUCT' },
  POISON: { FIRE: 'DETONATE' },
};

export function isElement(tile: Tile): tile is Element {
  return Object.hasOwn(matrix, tile);
}

export function paintReaction(old: Tile, incoming: Element, unit?: Unit): PaintReaction | undefined {
  const prior: Element[] = isElement(old) ? [old] : [];
  if (unit?.status?.poison) prior.push('POISON');
  if (unit?.status?.chill) prior.push('FROST');
  if (unit?.status?.burn) prior.push('FIRE');
  for (const element of prior) {
    const reaction = matrix[incoming][element];
    if (reaction) return reaction;
  }
}

function cross(state: BoardState, center: Pos): Unit[] {
  return state.units.filter(unit => unit.hp > 0 &&
    Math.abs(unit.pos.x - center.x) + Math.abs(unit.pos.y - center.y) <= 1);
}

type ReactionHandler = (state: BoardState, center: Pos, target?: Unit) => void;
const reactionEffects: Record<PaintReaction, ReactionHandler> = {
  MELT(state, _, target) {
    if (!target) return;
    addStatus(target, 'chill', -(target.status?.chill ?? 0));
    damage(state, target, 10, false, 'melt');
  },
  SUPERCONDUCT(state, center) {
    for (const unit of cross(state, center)) {
      unit.block = 0;
      addStatus(unit, 'vulnerable', 2);
    }
  },
  DETONATE(state, center, target) {
    detonatePoison(state, center, target);
  },
  OVERLOAD(state, center) {
    const victims = cross(state, center);
    for (const unit of victims) damage(state, unit, 6);
    for (const unit of victims) {
      if (unit.hp > 0 && !samePos(center, unit.pos)) push(state, unit, toward(center, unit.pos), 1);
    }
  },
};

export function detonatePoison(state: BoardState, center: Pos, target?: Unit, multiplier = 1): void {
  const stacks = target?.status?.poison ?? 0;
  if (target) addStatus(target, 'poison', -stacks);
  for (const unit of cross(state, center)) damage(state, unit, Math.floor(stacks * 2 * multiplier));
}

/** A conductor can branch or loop. Visit every conductive tile at most once. */
export function visitConduit(state: BoardState, origin: Pos, visit: (pos: Pos) => void): void {
  const queue = [origin];
  const visited = new Set<number>([origin.y * WIDTH + origin.x]);
  for (let i = 0; i < queue.length; i++) {
    const pos = queue[i];
    visit(pos);
    for (const neighbor of neighbors(pos)) {
      const key = neighbor.y * WIDTH + neighbor.x;
      if (visited.has(key) || tileAt(state, neighbor) !== 'SHOCK') continue;
      visited.add(key);
      queue.push(neighbor);
    }
  }
}

export function conductiveShock(state: BoardState, origin: Pos, amount = 5): void {
  if (tileAt(state, origin) !== 'SHOCK') return;
  visitConduit(state, origin, pos => {
    const unit = unitAt(state, pos);
    if (unit) damage(state, unit, amount);
  });
}

/** Paint impacts resolve one reaction, then the incoming element contacts the tile's occupant. */
export function paintTile(state: BoardState, pos: Pos, tile: Tile, shockPower = 5): void {
  if (!inBounds(pos)) return;
  const old = tileAt(state, pos);
  const target = unitAt(state, pos);
  const reaction = isElement(tile) ? paintReaction(old, tile, target) : undefined;
  const surface = reaction === 'MELT' && tile === 'FROST' ? 'NORMAL' : tile;
  setTerrain(state, pos, surface);
  loomPaint(state,pos,tile);
  if (reaction) {
    state.log.push({ kind: 'reaction', detail: reaction, to: { ...pos }, unitId: target?.id });
    twinReaction(state, target, tile, reaction);
    reactionEffects[reaction](state, pos, target);
  }
  if (tile === 'SHOCK') conductiveShock(state, pos, shockPower);
  else if (target && isElement(surface)) enterTerrain(state, target, pos);
}
