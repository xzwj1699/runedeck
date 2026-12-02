import { cardRange, legalCardTargets, rangeTiles } from '../engine/cards/range';
import { approachAims, freeStepTargets, stepsToReach } from '../engine/combat/freeStep';
import { validTargets } from '../engine/combat/resolver';
import { getHero, type CombatState } from '../engine/combat/state';
import { samePos } from '../engine/grid';
import type { Pos } from '../engine/types';

export type Aim = {kind:'cast'|'outside'|'step';pos:Pos};
export type Plan = ReturnType<typeof battleTargets>;
export function has(list:readonly Pos[],pos:Pos):boolean {return list.some(p=>samePos(p,pos));}
export function battleTargets(state:CombatState,index:number) {
  const card=state.hand[index],steps=freeStepTargets(state),hero=getHero(state);
  const pending=!!card && state.approachUndo?.index===index && state.approachUndo.cardId===card.id;
  const legal=card?validTargets(state,index):[];
  const recommended=pending?approachAims(state,index):[];
  const targetsEnemies=card && !['SELF','NONE','EMPTY_TILE','ANY_CONSTRUCT','AFTERIMAGE_TILE'].includes(card.targeting);
  const area=card && cardRange(card)==='AROUND_HERO' ? rangeTiles(state,hero,card) : undefined;
  const geometry=card?legalCardTargets(state,hero,card):[];
  const outside=targetsEnemies ? state.units.filter(u=>u.kind==='enemy' && u.hp>0 && !has(area??geometry,u.pos)).map(u=>u.pos) : [];
  const enables=card ? stepsToReach(state,index).filter(s=>s.targets.length) : [];
  const overlaps=!pending && enables.some(s=>has(legal,s.step));
  return {legal,steps,outside,enables,pending,overlaps,recommended};
}
export function tileAim(plan:Plan,pos:Pos,stepOnly=false,directAim=false):Aim|undefined {
  if(!stepOnly && !directAim && !plan.pending && plan.enables.some(s=>samePos(s.step,pos))) return {kind:'step',pos};
  if(!stepOnly && has(plan.legal,pos)) return {kind:'cast',pos};
  if(has(plan.steps,pos)) return {kind:'step',pos};
  if(!stepOnly && has(plan.outside,pos)) return {kind:'outside',pos};
}

export function defaultAim(plan:Plan):Aim|undefined {
  if(plan.pending) return plan.recommended.length===1?{kind:'cast',pos:plan.recommended[0]}:undefined;
  if(plan.legal.length) return {kind:'cast',pos:plan.legal[0]};
  if(plan.outside.length) return {kind:'outside',pos:plan.outside[0]};
}

export function cycleAim(plan:Plan,aim:Aim|undefined,reverse:boolean):Aim|undefined {
  const cast=plan.legal.length>0;
  const options=cast?plan.legal:plan.outside;
  if(!options.length) return;
  const index=aim?options.findIndex(p=>samePos(p,aim.pos)):-1;
  const next=index<0?(reverse?options.length-1:0):(index+(reverse?-1:1)+options.length)%options.length;
  return {kind:cast?'cast':'outside',pos:options[next]};
}
