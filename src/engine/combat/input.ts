import { resetTurn } from './turnReset';
import { inBounds } from '../board';
import type { Pos } from '../types';
import { freeStep } from './freeStep';
import { endTurn, playCard } from './resolver';
import type { CombatState } from './state';

export type CombatInput =
  | { kind:'play'; index:number; cardId:string; pos:Pos }
  | { kind:'step'; pos:Pos }
  | { kind:'end' }
  | { kind:'reset' };

export function isCombatInput(value:unknown):value is CombatInput {
  if (!value || typeof value!=='object' || !('kind' in value)) return false;
  if (value.kind==='end' || value.kind==='reset') return Object.keys(value).length===1;
  if (!('pos' in value) || !value.pos || typeof value.pos!=='object') return false;
  const p=value.pos;
  if (!('x' in p) || !('y' in p) || typeof p.x!=='number' || typeof p.y!=='number' || !inBounds({x:p.x,y:p.y})) return false;
  return value.kind==='step' || (value.kind==='play' && 'index' in value && typeof value.index==='number' &&
    Number.isSafeInteger(value.index) && value.index>=0 && 'cardId' in value && typeof value.cardId==='string');
}

/** A command identifies both the slot and the expected card. Reordered or stale hands cannot misplay. */
export function applyCombatInput(state:CombatState, input:CombatInput):boolean {
  if (state.outcome!=='active') return false;
  if (input.kind==='end') { endTurn(state); return true; }
  if (input.kind==='reset') return resetTurn(state);
  if (input.kind==='step') return freeStep(state,input.pos);
  return state.hand[input.index]?.id===input.cardId && playCard(state,input.index,input.pos);
}
