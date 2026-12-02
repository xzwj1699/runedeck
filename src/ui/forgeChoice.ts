import { canElevate,canFuse,canImprint } from '../engine/cards/fusion';
import { sigilIds } from '../engine/cards/sigils';
import type { Card,Refinement,SigilId } from '../engine/cards/types';
import type { RunState } from '../engine/run/runState';
import { remainingRoomActions } from '../engine/run/roomChoices';

export type ForgeMode = 'fuse'|'imprint'|'mythic';
export interface ForgeModes { fuse:boolean; imprint:boolean; mythic?:boolean; mythicUsed?:boolean }
export interface ForgeChoice {
  mode:ForgeMode;
  base:number;
  catalyst:number;
  sigil:SigilId;
  refinement:Refinement;
}
export const defaultChoice = ():ForgeChoice => ({mode:'fuse',base:0,catalyst:1,sigil:'ECHO',refinement:'power'});

export function roomForgeModes(run:RunState):ForgeModes {
  const ancient=run.phase==='forge' && run.act>=2;
  const actions=remainingRoomActions(run);
  return {fuse:actions.includes('fuse'),imprint:actions.includes('imprint'),
    ...(ancient && {mythic:actions.includes('mythic'),mythicUsed:!!run.mythicUsed})};
}
export function roomChoice(run:RunState,choice:ForgeChoice):ForgeChoice {
  const modes=roomForgeModes(run);
  const available=(['fuse','imprint','mythic'] as const).filter(m=>modes[m]);
  return legalChoice(run.deck,{...choice,mode:available.includes(choice.mode)?choice.mode:available[0]??choice.mode});
}

export function eligible(deck:readonly Card[],index:number,mode:ForgeMode):boolean {
  const card=deck[index];
  if(mode==='mythic') return canElevate(card);
  if(mode==='imprint') return sigilIds.some(id=>canImprint(card,id));
  return deck.some((other,j)=>j!==index && canFuse(card,other));
}

export function legalChoice(deck:readonly Card[],input:ForgeChoice):ForgeChoice {
  const base=deck[input.base] && eligible(deck,input.base,input.mode)?input.base:deck.findIndex((_,i)=>eligible(deck,i,input.mode));
  if(base<0) return {...input,base:-1,catalyst:-1};
  const card=deck[base];
  if(input.mode==='mythic') return {...input,base};
  if(input.mode==='imprint') {
    const allowed=sigilIds.filter(sigil=>canImprint(card,sigil));
    return {...input,base,sigil:allowed.includes(input.sigil)?input.sigil:allowed[0]};
  }
  const canUse=(i:number)=>!!deck[i] && i!==base && canFuse(card,deck[i]);
  return {...input,base,catalyst:canUse(input.catalyst)?input.catalyst:deck.findIndex((_,i)=>canUse(i))};
}
export function swapForgeChoice(deck:readonly Card[],input:ForgeChoice):ForgeChoice {
  if(input.mode!=='fuse') return input;
  const chosen=legalChoice(deck,input);
  return {...chosen,base:chosen.catalyst,catalyst:chosen.base};
}
