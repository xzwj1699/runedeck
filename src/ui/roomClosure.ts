import { sigilHint } from './cardRules';
import { remainingRoomActions,type RoomActionKind } from '../engine/run/roomChoices';
import type { RunState } from '../engine/run/runState';
import type { Text } from '../engine/types';
import { escape,tr,type Lang } from './i18n';
import { icon } from './runes';
import './roomClosure.css';

export type RoomAction={kind:'rest'|'gold'}|{kind:'fuse';base:number;catalyst:number}|
  {kind:'upgrade'|'imprint'|'mythic';index:number};
export interface RoomReceipt {kind:RoomActionKind|'reward'|'event'|'treasure';room:'campfire'|'forge'|'reward'|'event'|'treasure';title:Text;detail:Text;cardIndex?:number}
const names:Record<RoomActionKind,Text>={
  rest:{zh:'休息完成',en:'Rested'},gold:{zh:'获得金钥匙',en:'Gold Key acquired'},upgrade:{zh:'升级完成',en:'Card upgraded'},
  fuse:{zh:'融合完成',en:'Card fused'},imprint:{zh:'铭刻完成',en:'Sigil imprinted'},mythic:{zh:'传奇升华',en:'Mythic elevation'},
};

const actions:Record<RoomActionKind,Text>={
  rest:{zh:'休息',en:'Rest'},gold:{zh:'领取金钥匙',en:'Claim Gold Key'},upgrade:{zh:'升级',en:'Upgrade'},
  fuse:{zh:'融合',en:'Fuse'},imprint:{zh:'铭刻',en:'Imprint'},mythic:{zh:'升华',en:'Elevate'},
};

/** Capture immutable source cards before a successful room action replaces or removes them from the deck. */
export function captureRoomAction(run:RunState,action:RoomAction):()=>RoomReceipt {
  const room=run.phase==='campfire'?'campfire':'forge',kind=action.kind,oldHp=run.hp;
  const index=action.kind==='fuse'?action.base:'index' in action?action.index:-1;
  const base=run.deck[index],catalyst=action.kind==='fuse'?run.deck[action.catalyst]:undefined;
  const cardIndex=action.kind==='fuse' && action.catalyst<index?index-1:index;
  return ()=>{
    const card=run.deck[cardIndex];
    function detail(lang:Lang){
      const t=tr(lang);
      if(kind==='rest') return t('生命 ','HP ')+oldHp+' → '+run.hp+' / '+run.maxHp+' (+'+(run.hp-oldHp)+')';
      if(kind==='gold') return t('营地行动已用。已收集秘钥 ','Campfire action spent. Rift keys collected ')+(run.keys?.length??0)+'/3';
      if(kind==='fuse') return base.name[lang]+' + '+catalyst!.name[lang]+' → '+card.name[lang];
      if(kind==='imprint'){
        const added=card.sigils.filter(s=>!base.sigils.includes(s)).map(s=>sigilHint(s,lang)).join(' / ');
        return card.name[lang]+' · '+added+' · '+t('印记槽 ','Sigil slots ')+card.sigils.length+'/'+(card.mythic?3:2);
      }
      if(kind==='mythic') return card.name[lang]+' · '+t('传奇印记槽 ','Mythic sigil slots ')+card.sigils.length+'/3';
      const change=card.cost===base.cost?t('额外获得 3 格挡','Gain 3 extra Block'):t('费用 ','Cost ')+base.cost+' → '+card.cost;
      return base.name[lang]+' → '+card.name[lang]+' · '+change;
    }
    return {kind,room,title:names[kind],detail:{zh:detail('zh'),en:detail('en')},...(cardIndex>=0 && {cardIndex})};
  };
}

export function roomClosureView(receipt:RoomReceipt,run:RunState,lang:Lang):string{
  const t=tr(lang),remaining=remainingRoomActions(run);
  const other=remaining.length?t('仍可','Available')+' · '+remaining.map(id=>actions[id][lang]).join(' / '):'';
  return `<section class="room-receipt" data-room-receipt="${receipt.kind}" aria-label="${escape(receipt.title[lang])}">
    <span class="receipt-symbol" aria-hidden="true">${icon(receipt.kind==='rest'?'heart':receipt.kind==='gold'?'spark':'rune')}</span>
    <div role="status"><strong>${escape(receipt.title[lang])}</strong><p>${escape(receipt.detail[lang])}</p>${other?`<small data-room-remaining>${escape(other)}</small>`:''}</div>
    <button type="button" data-pile="deck">${icon('deck')} ${t('查看牌组','View deck')}</button></section>`;
}
