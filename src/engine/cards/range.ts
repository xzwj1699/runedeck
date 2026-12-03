import { HEIGHT, WIDTH, inBounds, samePos, unitAt } from '../board';
import type { BoardState, Pos, Text, Unit } from '../types';
import type { Card, CardRange, RangeSpec, TargetRule } from './types';
export type { CardRange } from './types';
export { restoreCardRange } from './restoreRange';

export const cells = Array.from({ length: WIDTH * HEIGHT }, (_, i) => ({ x: i % WIDTH, y: Math.floor(i / WIDTH) }));
export const manhattan = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const rangeNames: Record<CardRange, Text> = {
  MELEE: { zh: '贴身1', en: 'Melee 1' },
  REACH_2: { zh: '中距2', en: 'Reach 2' },
  HERO_ROW: { zh: '同行', en: 'Hero row' },
  RANGED_2_4: { zh: '远程 2–4', en: 'Range 2–4' },
  AROUND_HERO: { zh: '自身周围', en: 'Hero cross' },
  GLOBAL: { zh: '全场', en: 'Global' },
};
const descriptions: Record<CardRange, Text> = {
  MELEE: { zh: '正交相邻 1 格。从敌人右侧近战命中，伤害 +30%。', en: 'Orthogonally adjacent. Melee hits from the enemy’s right deal +30%.' },
  REACH_2: { zh: '曼哈顿距离 1–2。从敌人右侧打击，伤害 +30%。', en: 'Manhattan distance 1–2. Hits from the enemy’s right deal +30%.' },
  HERO_ROW: { zh: '沿英雄横行瞄准，各方向的首个敌方单位阻挡后方（可越过友方机关）。', en: 'Aim along the hero’s row. The first enemy on each side intercepts (clears allied constructs).' },
  RANGED_2_4: { zh: '曼哈顿距离 2–4。需要一条不被敌方单位挡住的最短路径（可越过友方机关）。', en: 'Manhattan distance 2–4. Requires one shortest path clear of enemies (clears allied constructs).' },
  AROUND_HERO: { zh: '以英雄为中心，自身或正交邻格的十字范围。', en: 'Centered on the hero and their four orthogonal neighbors.' },
  GLOBAL: { zh: '可选择棋盘上任意符合条件的目标。', en: 'Aim at any eligible target on the board.' },
};

export const cardRange = (card: Card): CardRange => card.range;
export const meleeReach = (relics?:readonly string[]) => relics?.includes('longhaft-rune') ? 2 : 1;

export function rangeDescription(card: RangeSpec): Text {
  if (card.range === 'HERO_ROW' && card.linePierce) {
    return { zh: '贯穿英雄所在横行的全部敌人。', en: 'Pierces all enemies in the hero’s row.' };
  }
  if (card.range === 'RANGED_2_4' && card.lob) {
    return { zh: '曼哈顿距离 2–4，越过中间单位。', en: 'Manhattan distance 2–4. Arcs over intervening units.' };
  }
  return descriptions[card.range];
}

/** A direct projectile can use any shortest route. Living units block passage, except allied constructs. */
function clearPath(board: BoardState, from: Pos, to: Pos): boolean {
  if (samePos(from, to)) return true;
  const next: Pos[] = [];
  if (from.x !== to.x) next.push({ x: from.x + Math.sign(to.x - from.x), y: from.y });
  if (from.y !== to.y) next.push({ x: from.x, y: from.y + Math.sign(to.y - from.y) });
  return next.some(p => {
    if (samePos(p, to)) return true;
    const blocker = unitAt(board, p);
    return (!blocker || blocker.kind === 'construct') && clearPath(board, p, to);
  });
}

export function inRange(board: BoardState, hero: Unit, spec: RangeSpec, pos: Pos): boolean {
  if (!inBounds(pos)) return false;
  const distance = manhattan(hero.pos, pos);
  if (spec.range === 'MELEE') return distance >= 1 && distance <= meleeReach(board.relics);
  if (spec.range === 'REACH_2') return distance >= 1 && distance <= 2;
  if (spec.range === 'AROUND_HERO') return distance <= 1;
  if (spec.range === 'RANGED_2_4') {
    return distance >= 2 && distance <= 4 && (!!spec.lob || clearPath(board, hero.pos, pos));
  }
  if (spec.range === 'HERO_ROW') {
    return distance > 0 && hero.pos.y === pos.y && (!!spec.linePierce || clearPath(board, hero.pos, pos));
  }
  return spec.range === 'GLOBAL';
}

export function rangeTiles(board: BoardState, hero: Unit, spec: RangeSpec): Pos[] {
  return cells.filter(pos => inRange(board, hero, spec, pos));
}

type Aim = RangeSpec & { targeting: TargetRule };

export function legalCardTargets(board: BoardState, hero: Unit, card: Aim): Pos[] {
  const rule = card.targeting;
  if (rule === 'AFTERIMAGE_TILE') {
    return (board.afterimages ?? []).filter(p => !unitAt(board,p) && inRange(board,hero,card,p));
  }
  if (rule === 'NONE' || rule === 'SELF') return [hero.pos];
  if (card.range === 'AROUND_HERO' && (rule === 'ROW' || rule === 'ANY_TILE')) {
    const hasVictim = board.units.some(u => u.kind === 'enemy' && u.hp > 0 && manhattan(u.pos, hero.pos) === 1);
    return rule === 'ANY_TILE' || hasVictim ? [hero.pos] : [];
  }
  if (rule === 'ANY_ENEMY' || rule === 'ANY_CONSTRUCT' || (rule === 'ROW' && card.range === 'HERO_ROW')) {
    const kind = rule === 'ANY_CONSTRUCT' ? 'construct' : 'enemy';
    return board.units.filter(u => u.kind === kind && u.hp > 0 && inRange(board, hero, card, u.pos)).map(u => u.pos);
  }
  return rangeTiles(board, hero, card).filter(pos => {
    if (rule === 'EMPTY_TILE') return !unitAt(board, pos);
    if (rule === 'ROW') return board.units.some(u => u.kind === 'enemy' && u.hp > 0 && u.pos.y === pos.y);
    if (rule === 'DIRECTION' || rule === 'ADJACENT') return manhattan(hero.pos, pos) === 1;
    return true;
  });
}
