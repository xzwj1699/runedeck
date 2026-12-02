import {canFuse} from './fusion';
import {matchResonance,resonances,type ResonanceId} from './resonances';
import type {Card} from './types';

export interface RadarPair {base:number;catalyst:number}
export interface RadarGroup {resonance:ResonanceId;pairs:RadarPair[]}
export interface RadarScan {groups:RadarGroup[];representative:number[];total:number}

function materialKey(c:Card):string {
  // Imprints and permanent upgrades can change the recipe, cost, targeting or resolution of copies with the same ID.
  return JSON.stringify([c.id,c.name,c.hero,c.type,c.rarity,c.upgraded,c.cost,c.xCost,c.range,c.lob,c.linePierce,
    c.targeting,c.effects,c.sigils,c.endTurnPenalty]);
}

/** Scan distinct materials in both orders; an identical pair requires two physical copies. */
export function scanResonances(deck:readonly Card[]):RadarScan {
  const materials=new Map<string,{first:number;second?:number}>();
  const representative=deck.map((card,index)=>{
    if(!canFuse(card,card)) return -1;
    const key=materialKey(card);
    const seen=materials.get(key);
    if(seen){
      seen.second??=index;
      return seen.first;
    }
    materials.set(key,{first:index});
    return index;
  });
  const buckets=new Map<ResonanceId,RadarPair[]>();
  let total=0;
  for(const base of materials.values()) for(const other of materials.values()){
    const catalyst=base===other?other.second:other.first;
    if(catalyst===undefined) continue;
    const a=deck[base.first],b=deck[catalyst];
    if(!canFuse(a,b)) continue;
    const id=matchResonance(a,b);
    if(!id) continue;
    let pairs=buckets.get(id);
    if(!pairs){pairs=[];buckets.set(id,pairs);}
    pairs.push({base:base.first,catalyst});
    total++;
  }
  const groups=resonances.flatMap(({id})=>{const pairs=buckets.get(id);return pairs?[{resonance:id,pairs}]:[];});
  return {groups,representative,total};
}
