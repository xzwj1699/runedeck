import type { TurnObserver } from './turnSequence';
import { discardCharm,useCharm } from '../charms/actions';
import { isCharmId,type CharmId } from '../charms/catalog';
import { approachWithCard,undoApproach } from './approach';
import { resetTurn } from './turnReset';
import { inBounds } from '../board';
import type { Pos } from '../types';
import { freeStep } from './freeStep';
import { endTurn, playCard } from './resolver';
import type { CombatState } from './state';

export type CombatInput =
  | { kind:'play'; index:number; cardId:string; pos:Pos }
  | { kind:'step'; pos:Pos }
  | { kind:'approach'; index:number; cardId:string; pos:Pos }
  | { kind:'undo-approach' }
  | { kind:'end' }
  | { kind:'reset' }
  | { kind:'charm'; slot:number; charmId:CharmId; pos:Pos }
  | { kind:'discard-charm'; slot:number; charmId:CharmId };

export function isCombatInput(value:unknown):value is CombatInput {
  if (!value || typeof value!=='object' || !('kind' in value)) return false;
  if (value.kind==='end' || value.kind==='reset' || value.kind==='undo-approach') return Object.keys(value).length===1;
  if (value.kind==='charm' || value.kind==='discard-charm') {
    if(!('slot' in value) || typeof value.slot!=='number' || !Number.isInteger(value.slot) || value.slot<0 || value.slot>=5 ||
      !('charmId' in value) || !isCharmId(value.charmId)) return false;
    if(value.kind==='discard-charm') return Object.keys(value).length===3;
  }
  if (!('pos' in value) || !value.pos || typeof value.pos!=='object') return false;
  const p=value.pos;
  if (!('x' in p) || !('y' in p) || typeof p.x!=='number' || typeof p.y!=='number' || !inBounds({x:p.x,y:p.y})) return false;
  return value.kind==='step' || value.kind==='charm' || ((value.kind==='play' || value.kind==='approach') && 'index' in value && typeof value.index==='number' &&
    Number.isSafeInteger(value.index) && value.index>=0 && 'cardId' in value && typeof value.cardId==='string');
}

/** A command identifies both the slot and the expected card. Reordered or stale hands cannot misplay. */
export function applyCombatInput(state:CombatState, input:CombatInput, observeTurn?:TurnObserver):boolean {
  if (state.outcome!=='active') return false;
  if(input.kind==='undo-approach') return undoApproach(state);
  if(input.kind==='approach') return approachWithCard(state,input.index,input.cardId,input.pos);
  if (input.kind==='end') {endTurn(state,undefined,observeTurn);return true;}
  if (input.kind==='reset') return resetTurn(state);
  if (input.kind==='charm') return state.belt?.[input.slot]===input.charmId && useCharm(state,input.slot,input.pos);
  if (input.kind==='discard-charm') return discardCharm(state,input.slot,input.charmId);
  if (input.kind==='step') return freeStep(state,input.pos);
  return state.hand[input.index]?.id===input.cardId && playCard(state,input.index,input.pos);
}
