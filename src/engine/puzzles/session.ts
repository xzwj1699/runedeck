import { applyCombatInput, isCombatInput, type CombatInput } from '../combat/input';
import type { CombatState } from '../combat/state';
import { createPuzzleBattle, puzzles } from './catalog';

export interface PuzzleAttempt {
  id:string;
  actions:CombatInput[];
  state:CombatState;
}

export function startPuzzle(id:string):PuzzleAttempt {
  return { id, state:createPuzzleBattle(id), actions:[] };
}

export function puzzleResult(attempt:PuzzleAttempt):'active'|'won'|'failed' {
  if (attempt.state.turn===1 && attempt.state.outcome==='victory') return 'won';
  return attempt.state.turn!==1 || attempt.state.outcome==='defeat' ? 'failed' : 'active';
}

export function commitPuzzle(attempt:PuzzleAttempt,input:CombatInput):boolean {
  if (puzzleResult(attempt)!=='active' || !applyCombatInput(attempt.state,input)) return false;
  attempt.actions.push(input.kind==='end' ? {kind:'end'} : {...input,pos:{...input.pos}});
  return true;
}

export function writePuzzle(attempt:PuzzleAttempt):string {
  return JSON.stringify({version:1,id:attempt.id,actions:attempt.actions});
}

export function readPuzzle(raw:string):PuzzleAttempt|undefined {
  try {
    const value:unknown=JSON.parse(raw);
    if (!value || typeof value!=='object' || !('version' in value) || value.version!==1 ||
        !('id' in value) || typeof value.id!=='string' || !puzzles.some(p=>p.id===value.id) ||
        !('actions' in value) || !Array.isArray(value.actions)) return;
    const attempt=startPuzzle(value.id);
    for (const input of value.actions) if (!isCombatInput(input) || !commitPuzzle(attempt,input)) return;
    return attempt;
  } catch { return; }
}
