import type { CombatInput } from '../combat/input';
import { createPuzzleBattle,puzzles } from './catalog';
import { searchFirstTurn } from './search';

/** Published levels have exhaustively tested shortest solutions. */
export function solvePuzzle(id:string):CombatInput[]|undefined {
  if(!puzzles.some(p=>p.id===id)) return;
  const result=searchFirstTurn(createPuzzleBattle(id),{positions:Infinity,transitions:Infinity});
  if(result.status==='solved') return result.actions;
}
