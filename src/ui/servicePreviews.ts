import {canImprint,imprintCard} from '../engine/cards/fusion';
import {sigils} from '../engine/cards/sigils';
import {canUpgrade,upgradeCard} from '../engine/cards/upgrade';
import type {Card,SigilId} from '../engine/cards/types';
import type {RunState} from '../engine/run/runState';
import type {ShopOffer} from '../engine/run/shop';
import {cardRulesText,effectText} from './cardRules';
import {cardName,printedCost,sigilList} from './handView';
import {escape,tr,type Lang} from './i18n';
import {resonanceTerm} from './resonanceView';
import {rangeBadge,rangeLabel} from './spatialView';
import './servicePreviews.css';

type Service = {kind:'upgrade'}|{kind:'remove'}|{kind:'imprint';sigil:SigilId};

export function shopService(offer:ShopOffer):Service|undefined {
  if(offer.kind==='imprint' && offer.sigil) return {kind:'imprint',sigil:offer.sigil};
  if(offer.kind==='remove') return {kind:'remove'};
}

export function serviceEligible(run:RunState,service:Service,card:Card):boolean {
  if(service.kind==='upgrade') return canUpgrade(card);
  if(service.kind==='imprint') return canImprint(card,service.sigil);
  return run.deck.length>1;
}

function slots(card:Card):string {return card.sigils.length+'/'+(card.mythic?3:2);}

function forecast(run:RunState,card:Card,service:Service,lang:Lang):string {
  const t=tr(lang);
  if(!serviceEligible(run,service,card)){
    if(service.kind==='upgrade') return t('这张牌无法升级。','This card cannot be upgraded.');
    if(service.kind==='remove') return t('牌组至少保留一张牌。','Keep at least one card in the deck.');
    return card.sigils.includes(service.sigil)?t('已有这枚印记。','This sigil is already present.'):
      card.sigils.length===(card.mythic?3:2)?t('印记槽已满。','All sigil slots are occupied.'):
      t('这张牌无法铭刻。','This card cannot be imprinted.');
  }
  if(service.kind==='remove') return t('永久移除此牌 · 牌组 ','Remove this card permanently · deck ')+run.deck.length+' → '+(run.deck.length-1);
  if(service.kind==='upgrade'){
    const after=upgradeCard(card);
    const change=card.cost!==after.cost?t('费用 ','Cost ')+printedCost(card)+' → '+printedCost(after):
      t('新增：','Add ')+after.effects.slice(card.effects.length).map(e=>effectText(after,e,lang)).join(' / ');
    return t('升级后 · ','After upgrade · ')+escape(after.name[lang])+' · '+escape(change);
  }
  const after=imprintCard(card,service.sigil),sigil=sigils[service.sigil];
  return t('铭刻后 · 印记槽 ','After imprint · slots ')+slots(card)+' → '+slots(after)+
    '<br><b>'+escape(sigil.name[lang])+'</b> · '+escape(sigil.description[lang]);
}

export function servicePreview(run:RunState,index:number,service:Service,lang:Lang,sold=false):string {
  const card=run.deck[index],t=tr(lang);
  if(!card) return t('没有可选卡牌。','No cards to select.');
  const heading='<div class="service-card-head"><strong data-service-name>'+cardName(card,lang)+'</strong><span data-service-cost>'+
    t('费用 ','Cost ')+printedCost(card)+'</span>'+rangeBadge(card,lang,run.relics)+'</div>';
  const rules=cardRulesText(card,lang);
  const current='<small>'+t('当前正文','Current rules')+'</small><p data-service-rules>'+escape(rules)+'</p>'+resonanceTerm(card,lang,true)+
    '<div data-service-sigils><small>'+t('印记槽 ','Sigil slots ')+slots(card)+'</small>'+sigilList(card,lang,true)+'</div>';
  const result=sold?t('服务已用。','Service purchased.'):forecast(run,card,service,lang);
  let updated='';
  if(!sold && service.kind==='imprint' && canImprint(card,service.sigil)){
    const after=cardRulesText(imprintCard(card,service.sigil),lang);
    if(after!==rules) updated='<small>'+t('铭刻后正文','Imprinted rules')+'</small><p data-service-after-rules>'+escape(after)+'</p>';
  }
  return heading+'<p data-service-change>'+result+'</p>'+current+updated;
}

export function servicePicker(run:RunState,service:Service,key:string,lang:Lang,sold=false):string {
  const t=tr(lang),id=escape(key);
  const first=Math.max(0,run.deck.findIndex(c=>serviceEligible(run,service,c)));
  const options=run.deck.map((card,i)=>'<option value="'+i+'"'+(i===first?' selected':'')+
    (!serviceEligible(run,service,card)?' disabled':'')+'>'+(i+1)+'. '+escape(card.name[lang])+' · '+rangeLabel(card,lang)+'</option>').join('');
  const noChoice=!run.deck.some(c=>serviceEligible(run,service,c));
  const select='<select data-service="'+id+'" aria-label="'+t('选择卡牌','Select card')+'" aria-controls="service-preview-'+id+'"'+
    (sold||noChoice?' disabled':'')+'>'+options+'</select>';
  return select+'<section id="service-preview-'+id+'" class="service-preview" data-service-preview="'+id+'" tabindex="0" aria-label="'+
    t('所选卡牌预览','Selected card preview')+'" aria-live="polite">'+servicePreview(run,first,service,lang,sold)+'</section>';
}

/** Keep a physical card selected when another shop service changes the permanent deck. */
export function bindServicePreviews(root:HTMLElement,getRun:()=>RunState|undefined,getLang:()=>Lang):()=>void {
  const selected=new Map<string,{card:Card;index:number}>();
  let visit:RunState|undefined,node:string|null|undefined;
  function update(select:HTMLSelectElement,restore:boolean) {
    const run=getRun(),key=select.dataset.service;
    if(!run || !key) return;
    const offer=run.phase==='shop'?run.shop?.offers.find(o=>o.id===key):undefined;
    const service=offer?shopService(offer):key==='upgrade' && run.phase==='campfire'?{kind:'upgrade'} as const:undefined;
    const panel=document.getElementById('service-preview-'+key);
    if(!service || !panel || !root.contains(panel)) return;
    const last=restore && selected.get(key);
    if(last){
      const same=run.deck.indexOf(last.card);
      const index=same>=0?same:run.deck[last.index]?.id===last.card.id?last.index:-1;
      if(index>=0 && (offer?.sold || !select.options[index]?.disabled)) select.value=String(index);
    }
    const index=Number(select.value),card=run.deck[index];
    if(card) selected.set(key,{card,index});else selected.delete(key);
    panel.innerHTML=servicePreview(run,index,service,getLang(),offer?.sold);
    panel.scrollTop=0;
  }
  root.addEventListener('change',e=>{
    if(e.target instanceof HTMLSelectElement && e.target.dataset.service) update(e.target,false);
  });
  return ()=>{
    const run=getRun();
    if(run!==visit || run?.nodeId!==node || (run?.phase!=='shop' && run?.phase!=='campfire')) selected.clear();
    visit=run;node=run?.nodeId;
    for(const field of root.querySelectorAll<HTMLSelectElement>('select[data-service]')) update(field,true);
  };
}
