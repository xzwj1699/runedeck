import { isCombatInput } from '../combat/input';
import { commitPuzzle,type PuzzleAttempt } from './attempt';
export { commitPuzzle,puzzleResult,puzzleActionCount,type PuzzleAttempt } from './attempt';
import { createPuzzleBattle, puzzles } from './catalog';

export function startPuzzle(id:string):PuzzleAttempt {
  return { id, state:createPuzzleBattle(id), actions:[] };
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
