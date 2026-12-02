import { applyCombatInput, isCombatInput, type CombatInput } from '../combat/input';
import type { TurnObserver } from '../combat/turnSequence';
import type { CombatState } from '../combat/state';
import { createPuzzleBattle, puzzles } from './catalog';

export interface PuzzleAttempt {
  id:string;
  actions:CombatInput[];
  awaitingResult?:true;
  state:CombatState;
}

export function startPuzzle(id:string):PuzzleAttempt {
  return { id, state:createPuzzleBattle(id), actions:[] };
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

export function writePuzzle(attempt:PuzzleAttempt):string {
  return JSON.stringify({version:1,id:attempt.id,actions:attempt.actions,...(attempt.awaitingResult && {awaitingResult:true})});
}

export function readPuzzle(raw:string):PuzzleAttempt|undefined {
  try {
    const value:unknown=JSON.parse(raw);
    if (!value || typeof value!=='object' || !('version' in value) || value.version!==1 ||
        !('id' in value) || typeof value.id!=='string' || !puzzles.some(p=>p.id===value.id) ||
        !('actions' in value) || !Array.isArray(value.actions)) return;
    const attempt=startPuzzle(value.id);
    for (const input of value.actions) if (!isCombatInput(input) || !commitPuzzle(attempt,input)) return;
    if(!('awaitingResult' in value) || value.awaitingResult!==true) delete attempt.awaitingResult;
    return attempt;
  } catch { return; }
}
