import { applyCombatInput,isCombatInput,type CombatInput } from '../combat/input';
import { decodeShareCode,encodeShareCode } from '../shareCode';
import type { SearchResult } from './search';
import { createWorkshopBattle,validWorkshop,type WorkshopDesign } from './workshop';

export const MAX_WORKSHOP_CODE=16_384;
export function readWorkshopCode(code:string):WorkshopDesign|undefined {
  if(typeof code!=='string' || code.length>MAX_WORKSHOP_CODE) return;
  const json=decodeShareCode('RP1:',code,true);
  if(!json) return;
  try {const design:unknown=JSON.parse(json);if(validWorkshop(design)) return design;} catch {return;}
}

/** Only transmit the design. Every recipient runs its own independent shortest-path verification. */
export function exportWorkshop(design:WorkshopDesign,result:SearchResult):string|undefined {
  if(result.status!=='solved' || !validWorkshop(design) || result.actions.length>2048) return;
  const attempt=restoreWorkshopAttempt(design,result.actions);
  if(attempt?.state.turn===1 && attempt.state.outcome==='victory') return encodeShareCode('RP1:',JSON.stringify(design));
}

export function restoreWorkshopAttempt(design:WorkshopDesign,inputs:unknown) {
  if(!validWorkshop(design) || !Array.isArray(inputs) || inputs.length>2048) return;
  const state=createWorkshopBattle(design),actions:CombatInput[]=[];
  for(const input of inputs) {
    if(state.turn!==1 || !isCombatInput(input) || !applyCombatInput(state,input)) return;
    actions.push('pos' in input?{...input,pos:{...input.pos}}:{...input});
  }
  return {id:'workshop',state,actions};
}
