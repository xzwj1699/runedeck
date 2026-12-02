import { canFuse, canImprint, fuseCards } from '../cards/fusion';
import { canUpgrade } from '../cards/upgrade';
import type { Card } from '../cards/types';
import { cardValue, deckProfile, rewardValue } from './deckValue';
import { canChooseEvent, eventCatalog } from '../run/events';
import { availableNodes, canClaimKey, canEnterRift, canForgeElevate, type RunState } from '../run/runState';
import { riftKeys, type RiftKey, type RoomType } from '../run/mapGen';
import type { BotAction, Expedition } from './bot';
import { hasBeltSpace } from '../run/charmLoot';

function bestIndex<T>(items:readonly T[],score:(item:T,index:number)=>number):number {
  let index=-1, best=-Infinity;
  items.forEach((item,i)=>{const n=score(item,i);if(n>best){index=i;best=n;}});
  return index;
}

function materials(run: RunState): BotAction<'fuse'> | undefined {
  const profile=deckProfile(run.deck);
  let best=-Infinity, choice: BotAction<'fuse'> | undefined;
  const visited=new Set<string>();
  for(const [i,a] of run.deck.entries()) for(const [j,b] of run.deck.entries()) {
    if(i===j || !canFuse(a,b)) continue;
    const id=[a,b].map(c=>[c.id,c.upgraded,c.cost,c.sigils.join('/')].join('|')).join('>');
    if(visited.has(id)) continue;
    visited.add(id);
    for(const refinement of ['power','discount'] as const) {
      const hybrid=fuseCards(a,b,refinement);
      // The two source cards ultimately occupy one draw slot. A useful, accessible base aim matters.
      const access = a.targeting==='ANY_CONSTRUCT' ? Math.min(0,profile.summons-2) :
        a.targeting==='SELF' || a.targeting==='ANY_TILE' || a.targeting==='EMPTY_TILE' ? .9 : .45;
      const repeated = hybrid.resonance && run.deck.some(c=>c.resonance===hybrid.resonance) ? 1.7 : 0;
      const score=cardValue(hybrid,profile)-.28*(cardValue(a,profile)+cardValue(b,profile))+
        access+Number(!!hybrid.resonance)*1.8-repeated;
      if(score>best) { best=score; choice={kind:'fuse',a:i,b:j,refinement}; }
    }
  }
  return choice;
}

const keyRooms: Partial<Record<RoomType,RiftKey>> = {elite:'red',treasure:'blue',campfire:'gold'};
function route(run:RunState,expedition:Expedition):BotAction {
  const nodes=availableNodes(run);
  if (expedition==='rift') {
    const room=nodes.find(n=>keyRooms[n.type] && !run.keys?.includes(keyRooms[n.type]!));
    if (room) return {kind:'enter',id:room.id};
  }
  const health=run.hp/run.maxHp;
  const values:Record<RoomType,number>={
    battle:4, boss:15, elite:health>.78 ? 6.5 : 2, shop:run.gold>=64 ? 9 : 3,
    forge:health>.3 && run.act>=2 && !run.mythicUsed && run.deck.some(c=>c.fusedFrom) ? 13 : run.deck.length>=7 ? 8 : 4, event:6, campfire:health<.68 ? 11 : 7, treasure:9.5,
  };
  // Seeded route variety is independent of the hidden contents and RNG of each room.
  const i=bestIndex(nodes,node=>values[node.type]+((run.seed + node.lane*7+node.row*3)%13)*.17);
  return i>=0 ? {kind:'enter',id:nodes[i].id} : {kind:'done'};
}

export function roomAction(run:RunState,expedition:Expedition='standard'):BotAction {
  if(run.phase==='map') return route(run,expedition);
  if (expedition==='rift') {
    const key=riftKeys.find(key=>canClaimKey(run,key));
    if (key) return {kind:'key',key};
  }
  const profile=deckProfile(run.deck);
  const value=(card:Card)=>cardValue(card,profile);
  const reward=(card:Card)=>rewardValue(card,profile);
  if(run.phase==='reward'){
    if(run.reward?.charm && hasBeltSpace(run)) return {kind:'take-charm'};
    const cards=run.reward?.cards ?? [];
    const index=bestIndex(cards,c=>reward(c));
    return {kind:'reward',index:index>=0 && (run.deck.length<12 || reward(cards[index])>7) ? index : null,
      ...(expedition==='rift' && canEnterRift(run) && {openRift:true})};
  }
  if(run.phase==='shop'){
    const offers=(run.shop?.offers ?? []).filter(o=>!o.sold && o.price<=run.gold);
    const relic=offers.find(o=>o.kind==='relic');
    if(relic) return {kind:'buy',id:relic.id};
    const curse=run.deck.findIndex(c=>c.type==='curse' || c.type==='status');
    const remove=offers.find(o=>o.kind==='remove');
    if(curse>=0 && remove && run.deck.length>1) return {kind:'buy',id:remove.id,index:curse};
    const imprint=offers.find(o=>o.kind==='imprint');
    if(imprint?.sigil){
      const i=bestIndex(run.deck,c=>canImprint(c,imprint.sigil!) ? value(c) : -Infinity);
      if(i>=0) return {kind:'buy',id:imprint.id,index:i};
    }
    const cards=offers.filter(o=>o.card);
    const i=bestIndex(cards,o=>reward(o.card!));
    if(i>=0 && reward(cards[i].card!)>6) return {kind:'buy',id:cards[i].id};
    const stone=offers.find(o=>o.kind==='charm');
    if(stone && hasBeltSpace(run)) return {kind:'buy',id:stone.id};
    return {kind:'leave'};
  }
  if(run.phase==='campfire'){
    if(run.hp<run.maxHp*.75) return {kind:'rest'};
    const i=bestIndex(run.deck,c=>canUpgrade(c) && c.cost>0 ? value(c) : -Infinity);
    if(i>=0) return {kind:'upgrade',index:i};
    if(run.hp<run.maxHp) return {kind:'rest'};
    const free=run.deck.findIndex(canUpgrade);
    return free>=0 ? {kind:'upgrade',index:free} : {kind:'leave'};
  }
  if(run.phase==='forge'){
    if(!run.forgeUsed?.fusion && run.deck.length>=5){
      const action=materials(run);
      if(action) return action;
    }
    if(!run.mythicUsed && run.act>=2) {
      const index=bestIndex(run.deck,(card,i)=>canForgeElevate(run,i) ? value(card)+Number(!!card.resonance)*2 : -Infinity);
      if(index>=0) return {kind:'elevate',index};
    }
    if(!run.forgeUsed?.imprint){
      for(const sigil of ['ECHO','LEECH','PIERCE','INNATE'] as const) {
        const i=bestIndex(run.deck,c=>canImprint(c,sigil) ? value(c) : -Infinity);
        if(i>=0) return {kind:'imprint',index:i,sigil};
      }
    }
    return {kind:'leave'};
  }
  if(run.phase==='event'){
    const event=eventCatalog.get(run.eventId??'');
    if(!event) return {kind:'done'};
    const i=bestIndex(event.choices,(choice,index)=>{
      if(!canChooseEvent(run,event.id,index)) return -Infinity;
      const o=choice.outcome;
      let hp=o.hp??0;
      if(hp>0) hp=Math.min(hp,run.maxHp-run.hp);
      return hp*(run.hp/run.maxHp<.5 ? 2 : .85)+(o.gold??0)*.21+(o.maxHp??0)*1.7+
        Number(o.relic??false)*12+Number(o.fuse??false)*7+Number(!!o.imprint)*9+Number(o.removeCurse??false)*8+Number(!!o.charm)*5+
        (o.card ? ['debt','frailty','scorch','icebind'].includes(o.card) ? -8 : 3 : 0);
    });
    return {kind:'event',index:i};
  }
  return run.phase==='treasure' ? {kind:'leave'} : {kind:'done'};
}
