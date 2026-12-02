import { applyCombatInput, type CombatInput } from '../combat/input';
import type { TurnObserver } from '../combat/turnSequence';
import type { CombatState } from '../combat/state';

export interface PuzzleAttempt {
  id:string;
  actions:CombatInput[];
  awaitingResult?:true;
  state:CombatState;
}

/** A successful undo cancels its preceding approach in the score. Both inputs remain replayable. */
export function puzzleActionCount(attempt:PuzzleAttempt):number {
  return attempt.actions.reduce((total,input)=>total+(input.kind==='undo-approach' ? -1 : 1),0);
}

export function puzzleResult(attempt:PuzzleAttempt):'active'|'won'|'failed' {
  if (attempt.state.turn===1 && attempt.state.outcome==='victory') return 'won';
  return attempt.state.turn!==1 || attempt.state.outcome==='defeat' ? 'failed' : 'active';
}

export function commitPuzzle(attempt:PuzzleAttempt,input:CombatInput,observe?:TurnObserver):boolean {
  if (puzzleResult(attempt)!=='active' || !applyCombatInput(attempt.state,input,observe)) return false;
  if(puzzleResult(attempt)!=='active') attempt.awaitingResult=true;
  attempt.actions.push('pos' in input ? {...input,pos:{...input.pos}} : {...input});
  return true;
}
