import { canFuse, canImprint } from '../cards/fusion';
import type { Card, EffectStep } from '../cards/types';
import { canChooseEvent, eventCatalog } from '../run/events';
import { availableNodes, type RunState } from '../run/runState';
import type { RoomType } from '../run/mapGen';
import type { BotAction } from './bot';

const weights: Record<EffectStep['kind'],number> = {
  DAMAGE:1,ROW_DAMAGE:1.32,BLOCK:.64,BLOCK_SLAM:1.7,COUNTER:.72,PUSH:2.65,PULL:1.5,SWAP:2,MOVE:3,
  DRAW:2.4,GAIN_ENERGY:4,GAIN_STEP:2,SET_TILE:0,SUMMON:0,OVERCHARGE:2.6,DETONATE_CONSTRUCTS:.86,
};

function value(card:Card):number {
  if (card.type==='status' || card.type==='curse') return -12;
  let total=0;
  for(const step of card.effects){
    if(step.kind==='SET_TILE') total+=step.tile==='CHASM' ? 8.5 : step.tile==='RUNE_AMP' ? 3.5 : step.shape ? 7 : 4.5;
    else if(step.kind==='SUMMON') total+=(step.construct==='turret' ? 7.8 : 5.0)+step.amount*.15;
    else total+=step.amount*weights[step.kind];
  }
  return (total+card.sigils.length*2.5)/(0.8+card.cost*.54);
}

function bestIndex<T>(items:readonly T[],score:(item:T,index:number)=>number):number {
  let index=-1, best=-Infinity;
  items.forEach((item,i)=>{const n=score(item,i);if(n>best){index=i;best=n;}});
  return index;
}

function rewardValue(run:RunState,card:Card):number {
  const copies=run.deck.filter(c=>c.id===card.id).length;
  return value(card) - copies*1.8 + (card.hero===run.hero ? .4 : 0);
}

function materials(run:RunState):[number,number]|undefined {
  let best=-Infinity, pair:[number,number]|undefined;
  for(const [i,a] of run.deck.entries()) for(const [j,b] of run.deck.entries()){
    if(i===j || !canFuse(a,b)) continue;
    const cost=Math.min(3, Math.max(a.cost,b.cost)+Number(a.cost>0 && b.cost>0 && a.rarity!==b.rarity));
    const total=(value(a)+value(b)) / (1+cost*.22) + Number(a.targeting==='ANY_ENEMY')*1.5 +
      Number(a.targeting===b.targeting) + Number(!a.sigils.length && !b.sigils.length)*1.5;
    if(total>best){best=total;pair=[i,j];}
  }
  return pair;
}

function route(run:RunState):BotAction {
  const nodes=availableNodes(run);
  const health=run.hp/run.maxHp;
  const values:Record<RoomType,number>={
    battle:4, boss:15, elite:health>.78 ? 6.5 : 2, shop:run.gold>=64 ? 9 : 3,
    forge:run.deck.length>=7 ? 8 : 4, event:6, campfire:health<.68 ? 11 : 7, treasure:9.5,
  };
  // Seeded route variety is independent of the hidden contents and RNG of each room.
  const i=bestIndex(nodes,node=>values[node.type]+((run.seed + node.lane*7+node.row*3)%13)*.17);
  return i>=0 ? {kind:'enter',id:nodes[i].id} : {kind:'done'};
}

export function roomAction(run:RunState):BotAction {
  if(run.phase==='map') return route(run);
  if(run.phase==='reward'){
    const cards=run.reward?.cards ?? [];
    const index=bestIndex(cards,c=>rewardValue(run,c));
    return {kind:'reward',index:index>=0 && (run.deck.length<12 || rewardValue(run,cards[index])>7) ? index : null};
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
    const i=bestIndex(cards,o=>rewardValue(run,o.card!));
    if(i>=0 && rewardValue(run,cards[i].card!)>6) return {kind:'buy',id:cards[i].id};
    return {kind:'leave'};
  }
  if(run.phase==='campfire'){
    if(run.hp<run.maxHp*.75) return {kind:'rest'};
    const i=bestIndex(run.deck,c=>!c.upgraded && c.cost>0 && c.type!=='curse' && c.type!=='status' ? value(c) : -Infinity);
    return i>=0 ? {kind:'upgrade',index:i} : {kind:'rest'};
  }
  if(run.phase==='forge'){
    if(!run.forgeUsed?.fusion && run.deck.length>=5){
      const pair=materials(run);
      if(pair) return {kind:'fuse',a:pair[0],b:pair[1]};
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
        Number(o.relic??false)*12+Number(o.fuse??false)*7+Number(!!o.imprint)*9+Number(o.removeCurse??false)*8+
        (o.card ? ['debt','frailty','scorch','icebind'].includes(o.card) ? -8 : 3 : 0);
    });
    return {kind:'event',index:i};
  }
  return run.phase==='treasure' ? {kind:'leave'} : {kind:'done'};
}
