import { inBounds, samePos, step, toward, unitAt } from '../../board';
import type { EffectStep } from '../../cards/types';
import { addStatus, setTerrain } from '../../terrain';
import type { BoardState, Pos, Unit } from '../../types';

export function chainAllowsCrossing(board: BoardState, from: Pos, to: Pos, swapWith?: Unit): boolean {
  return from.y === to.y || !board.units.some(boss => boss.templateId === 'chain-warden' &&
    boss.hp > 0 && boss.lockedRow === from.y && boss !== swapWith);
}

export function chainAllowsAim(board: BoardState, hero: Unit, pos: Pos, effects: readonly EffectStep[]): boolean {
  const movement=effects.find(e=>e.kind==='MOVE' || e.kind==='REWIND' || e.kind==='SWAP');
  return !movement || chainAllowsCrossing(board,hero.pos,pos,movement.kind==='SWAP'?unitAt(board,pos):undefined);
}

/** The hook's fixed direction can be dodged or intercepted. Its first pull cell becomes hazardous. */
export function chainStart(board: BoardState, boss: Unit): void {
  delete boss.lockedRow;
  if (boss.intent?.kind !== 'line') return;
  const hero = board.units.find(u => u.kind === 'hero' && u.hp > 0);
  if (!hero) return;
  boss.lockedRow = hero.pos.y;
  board.log.push({ kind: 'boss', detail: 'chain-lock', unitId: boss.id, amount: hero.pos.y, to: { ...hero.pos } });
  const trap = step(hero.pos, toward(hero.pos, boss.pos));
  if (!inBounds(trap) || unitAt(board, trap)) return;
  const tile = boss.phase === 2 || (board.turn ?? 1) % 4 === 3 ? 'FIRE' : 'SPIKE';
  setTerrain(board, trap, tile);
  board.log.push({ kind: 'boss', detail: 'chain-trap', unitId: boss.id, to: trap });
}

/** Only actual player-caused displacement of the Warden tears its anchor loose. */
export function chainDisplaced(board: BoardState, unit: Unit, from: Pos): void {
  if (!board.playerAction || unit.templateId !== 'chain-warden' || unit.lockedRow === undefined || samePos(from,unit.pos)) return;
  delete unit.lockedRow;
  delete unit.intent;
  unit.interruptedTurn = board.turn ?? 0;
  unit.block = 0;
  addStatus(unit, 'vulnerable', 2);
  board.log.push({ kind: 'boss', detail: 'anchor-break', unitId: unit.id, from: { ...from }, to: { ...unit.pos }, amount: 2 });
}
