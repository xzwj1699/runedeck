import { cells, inRange } from '../cards/range';
import type { Card } from '../cards/types';
import { cloneCombat, getHero, type CombatState } from '../combat/state';
import { neighbors, tileAt } from '../elements';
import { samePos, unitAt, WIDTH } from '../board';
import type { Pos } from '../types';

const key = (p: Pos) => p.y * WIDTH + p.x;
const offensive = (card: Card) => card.targeting !== 'ANY_CONSTRUCT' && card.targeting !== 'EMPTY_TILE' && card.effects.some(e =>
  e.kind === 'DAMAGE' || e.kind === 'ROW_DAMAGE' || e.kind === 'BLOCK_SLAM' || e.kind === 'PUSH' || e.kind === 'PULL');

/** Distance through traversable cells to a firing position, including routes around occupied cells. */
export function positioning(state: CombatState): (pos: Pos) => number {
  const visible = state.hand.filter(offensive);
  // When no offensive card is face up, only the deck's known ranges matter. Pile order never enters the calculation.
  const available = visible.length ? visible : [...state.drawPile, ...state.discardPile].filter(offensive);
  const ranges = [...new Map(available.map(card => [[card.range, !!card.lob, !!card.linePierce].join('/'), card])).values()];
  const probe = cloneCombat(state), hero = getHero(probe), origin = hero.pos;
  const foes = probe.units.filter(u => u.kind === 'enemy' && u.hp > 0 && u.templateId !== 'rock-pillar');
  const travel = cells.map(p => {
    const occupant = unitAt(probe,p);
    if ((occupant && occupant !== hero) || tileAt(probe,p) === 'CHASM') return Infinity;
    return ['FIRE','POISON','SPIKE'].includes(tileAt(probe,p)) ? 3 : 1;
  });
  const queue: Pos[] = [], distance = cells.map(() => Infinity);
  for (const cell of cells) {
    if (!Number.isFinite(travel[key(cell)])) continue;
    hero.pos = cell;
    if (!ranges.some(card => foes.some(foe => inRange(probe,hero,card,foe.pos)))) continue;
    distance[key(cell)] = 0;
    queue.push(cell);
  }
  hero.pos = origin;
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const next = queue[cursor], cost = distance[key(next)] + travel[key(next)];
    for (const from of neighbors(next)) {
      const i = key(from);
      if (!Number.isFinite(travel[i]) || distance[i] <= cost) continue;
      distance[i] = cost;
      queue.push(from);
    }
  }
  let idleTurns=0;
  for (let i=state.log.length-1; i>=0 && idleTurns<8; i--) {
    const e=state.log[i];
    if (e.kind==='damage' && (e.amount??0)>0 && foes.some(foe=>foe.id===e.unitId)) break;
    if (e.kind==='turn') idleTurns++;
  }
  const pursuit = 1.65 + Math.max(0,idleTurns-2) * 2.8;
  return p => {
    const d = distance[key(p)];
    return Number.isFinite(d) ? -d*pursuit : samePos(p,origin) ? 0 : -1;
  };
}
