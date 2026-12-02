import type { BoardState, Unit } from '../../types';

export const riftCap = (boss: Unit) => Math.ceil(boss.maxHp*(boss.phase===2 ? .4 : .35));
export const riftFloor = (boss: Unit, turn: number) => turn<=1 ? Math.ceil(boss.maxHp*2/3) : turn===2 ? Math.ceil(boss.maxHp/3) : 0;

export function remainingRiftDamage(state: BoardState, boss: Unit): number {
  const turn=state.turn??1;
  const spent=boss.riftBudgetTurn===turn ? boss.riftWounds??0 : 0;
  return Math.max(0,Math.min(riftCap(boss)-spent,boss.hp-riftFloor(boss,turn)));
}

/** Called after Block for every damage source, including piercing, reactions and board hazards. */
export function cappedRiftLoss(state: BoardState, boss: Unit, requested: number): number {
  if (boss.templateId!=='rift-sovereign') return requested;
  const turn=state.turn??1;
  const actual=Math.min(remainingRiftDamage(state,boss),requested);
  boss.riftWounds=(boss.riftBudgetTurn===turn ? boss.riftWounds??0 : 0)+actual;
  boss.riftBudgetTurn=turn;
  if (actual<requested) state.log.push({kind:'boss',detail:'rift-limit',unitId:boss.id,amount:requested-actual});
  return actual;
}
