import type { Card } from '../cards/types';
import type { CombatEvent } from '../types';
import type { CombatState } from '../combat/state';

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

export function stamp(state:CombatState,previous?:LogStamp,cache?:WeakMap<Card,string>) {
  const log=logStamp(state.log,previous);
  function cardDigest(card:Card):string {
    const cached=cache?.get(card);
    if(cached) return cached;
    const digest=checksum(card);
    cache?.set(card,digest);
    return digest;
  }
  return {log,digest:checksum({...state,log,hand:state.hand.map(cardDigest),drawPile:state.drawPile.map(cardDigest),
    discardPile:state.discardPile.map(cardDigest),crucibleMaterials:state.crucibleMaterials?.map(cardDigest)})};
}
