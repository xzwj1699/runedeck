import { sigils } from '../engine/cards/sigils';
import { charmCatalog } from '../engine/charms/catalog';
import { relicCatalog } from '../engine/relics/catalog';
import { eventCatalog } from '../engine/run/events';
import type { RunState } from '../engine/run/runState';
import type { Text } from '../engine/types';
import { tr, type Lang } from './i18n';
import { keyName } from './riftView';
import type { RoomReceipt } from './roomClosure';

type LootAction='event'|'reward'|'treasure';
const titles:Record<LootAction,Text>={
  event:{zh:'奇遇结果',en:'Event outcome'},reward:{zh:'战利品已结算',en:'Battle rewards collected'},
  treasure:{zh:'宝箱已开启',en:'Treasure claimed'},
};
function added<T>(before:readonly T[],after:readonly T[]):T[] {
  const remaining=[...before];
  return after.filter(item=>{
    const index=remaining.indexOf(item);
    if(index<0) return true;
    remaining.splice(index,1);
    return false;
  });
}

const signed=(n:number)=>n>0?'+'+n:String(n);
const change=(label:string,start:number,end:number)=>label+' '+start+' → '+end+' ('+signed(end-start)+')';

/** Snapshot the permanent inventory, then describe only the changes the transaction actually committed. */
export function captureLoot(run:RunState,kind:LootAction,index?:number):()=>RoomReceipt {
  const before={hp:run.hp,maxHp:run.maxHp,gold:run.gold,deck:[...run.deck],belt:[...(run.belt??[])],
    relics:[...run.relics],keys:[...(run.keys??[])]};
  const dropped=kind==='reward'?run.reward?.charm:undefined;
  const event=kind==='event'?eventCatalog.get(run.eventId??''):undefined,choice=event?.choices[index??-1];
  return ()=>{
    const removed=added(run.deck,before.deck),gained=added(before.deck,run.deck);
    const newRelics=added(before.relics,run.relics),newStones=added(before.belt,run.belt??[]),keys=added(before.keys,run.keys??[]);
    function describe(lang:Lang){
      const t=tr(lang),facts:string[]=[];
      if(run.gold!==before.gold) facts.push(t('金币 ','Gold ')+signed(run.gold-before.gold));
      if(run.maxHp!==before.maxHp) facts.push(change(t('生命上限','Max HP'),before.maxHp,run.maxHp));
      if(run.hp!==before.hp || choice?.outcome.hp) facts.push(change(t('生命','HP'),before.hp,run.hp));
      for(const id of newRelics) facts.push(t('获得遗物 ','Relic gained · ')+(relicCatalog.get(id)?.name[lang]??id));
      for(const id of keys) facts.push(t('获得','Acquired ')+keyName(id,lang));
      for(const id of newStones) facts.push(t('符石入带 ','Charm stowed · ')+charmCatalog.get(id)!.name[lang]);
      if(dropped && !newStones.includes(dropped)) facts.push(t('腰带已满，留下 ','Belt full, left behind · ')+charmCatalog.get(dropped)!.name[lang]);
      for(const card of gained){
        const previous=removed.find(c=>c.id===card.id);
        const marks=previous?added(previous.sigils,card.sigils):[];
        if(marks.length) facts.push(t('铭刻 ','Imprinted ')+card.name[lang]+' · '+marks.map(id=>sigils[id].name[lang]).join(' / '));
        else if(card.fusedFrom && choice?.outcome.fuse) facts.push(t('融合 ','Fused ')+removed.map(c=>c.name[lang]).join(' + ')+' → '+card.name[lang]);
        else facts.push((card.type==='curse'?t('获得诅咒 ','Curse gained · '):t('获得卡牌 ','Card gained · '))+card.name[lang]);
      }
      if(choice?.outcome.removeCurse) for(const card of removed) facts.push(t('移除诅咒 ','Curse removed · ')+card.name[lang]);
      if(!facts.length) facts.push(t('保留了现有资源。','Kept your resources.'));
      return facts.join(' · ');
    }
    const title=event && choice ? {zh:event.name.zh+' · '+choice.label.zh,en:event.name.en+' · '+choice.label.en} : titles[kind];
    return {kind,room:kind,title,detail:{zh:describe('zh'),en:describe('en')}};
  };
}
