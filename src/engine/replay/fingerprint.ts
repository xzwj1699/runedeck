import type { Card } from '../cards/types';
import type { CombatEvent } from '../types';
import type { TurnStart } from '../combat/turnReset';
import type { CombatPosition, CombatState } from '../combat/state';

export function wireCopy<T>(value:T):T {
  return JSON.parse(JSON.stringify(value));
}

function canonical(value:unknown):string {
  return JSON.stringify(value,(_,item:unknown)=>{
    if(!item || typeof item!=='object' || Array.isArray(item)) return item;
    const source=item as Record<string,unknown>;
    return Object.fromEntries(Object.keys(source).sort().map(k=>[k,source[k]]));
  });
}

/** Two independent 32-bit accumulators detect corrupt or rules-incompatible recordings. */
function hash(text:string):string {
  let a=0x811c9dc5,b=0x9e3779b9;
  for(let i=0;i<text.length;i++) {
    const c=text.charCodeAt(i);
    a=Math.imul(a^c,0x01000193);
    b=Math.imul(b^c,0x85ebca6b);b^=b>>>13;
  }
  return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}

export const checksum=(value:unknown)=>hash(canonical(value));
export interface LogStamp { count:number; digest:string }

/** Simulation only appends immutable events. Roll forward across the new action's exact event sequence. */
function logStamp(log:CombatEvent[],previous?:LogStamp):LogStamp {
  let digest=previous?.digest??'0000000000000000';
  for(let i=previous?.count??0;i<log.length;i++) digest=hash(digest+canonical(log[i]));
  return {count:log.length,digest};
}

export function stampCache() {
  return {cards:new WeakMap<Card,string>(), checkpoints:new WeakMap<TurnStart,string>()};
}

export function stamp(state:CombatState,previous?:LogStamp,cache=stampCache()) {
  const log=logStamp(state.log,previous);
  function cardDigest(card:Card):string {
    let value=cache.cards.get(card);
    if(!value) { value=checksum(card); cache.cards.set(card,value); }
    return value;
  }
  function piles(position:CombatPosition) {
    return {hand:position.hand.map(cardDigest),drawPile:position.drawPile.map(cardDigest),
      discardPile:position.discardPile.map(cardDigest),crucibleMaterials:position.crucibleMaterials?.map(cardDigest)};
  }
  let checkpoint:string|undefined;
  if(state.turnStart) {
    const opening=state.turnStart;
    checkpoint=cache.checkpoints.get(opening);
    if(!checkpoint) {
      checkpoint=checksum([opening.logLength,{...opening.position,...piles(opening.position)}]);
      cache.checkpoints.set(opening,checkpoint);
    }
  }
  return {log,digest:checksum({...state,log,...piles(state),turnStart:checkpoint})};
}
