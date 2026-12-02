import { beltCapacity, charms, type CharmId } from '../charms/catalog';
import { PRNG } from '../prng';

interface Carrier {belt?:CharmId[];relics:readonly string[]}
type Source='battle'|'elite'|'boss'|'shop';
const chances:Record<Source,{drop:number;rare:number;uncommon:number}>={
  battle:{drop:.35,rare:.08,uncommon:.27},elite:{drop:.75,rare:.2,uncommon:.45},
  boss:{drop:1,rare:.4,uncommon:.6},shop:{drop:1,rare:.2,uncommon:.4},
};
export const charmPrices={common:20,uncommon:28,rare:40} as const;
export function hasBeltSpace(carrier:Carrier):boolean {
  return (carrier.belt?.length??0)<beltCapacity(carrier.relics);
}
export function stowCharm(carrier:Carrier,id:CharmId):boolean {
  if(!hasBeltSpace(carrier))return false;
  (carrier.belt??=[]).push(id);
  return true;
}

/** An independent stream lets an old expedition retain the same card, gold and encounter rolls. */
export function charmLoot(seed:number,source:Source) {
  const rng=new PRNG(seed^0x4b9571ab),odds=chances[source];
  if(!rng.chance(odds.drop))return;
  const tier=rng.nextFloat();
  const rarity=tier<odds.rare?'rare':tier<odds.rare+odds.uncommon?'uncommon':'common';
  return rng.pick(charms.filter(c=>c.rarity===rarity));
}
export function bossBelt(carrier:Carrier,seed:number):CharmId[] {
  const belt=[...(carrier.belt??[])];
  if(carrier.relics.includes('starlight-satchel') && hasBeltSpace(carrier)){
    const stone=new PRNG(seed^0x5d10b9ad).pick(charms.filter(c=>c.rarity==='rare'));
    belt.push(stone.id);
  }
  return belt;
}
