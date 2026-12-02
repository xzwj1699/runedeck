import { beltCapacity } from '../engine/charms/catalog';
import type { CombatState } from '../engine/combat/state';
import { relicCatalog, type Relic } from '../engine/relics/catalog';
import { escape,tr,type Lang } from './i18n';
import { relicArt } from './relicArt';
import './relicStrip.css';

type BadgeState='owned'|'ready'|'spent'|'count'|'passive';
interface Reading {state:BadgeState; mark:string; text:string; count?:number}

function triggerCounts(combat?:CombatState):Map<string,number> {
  const counts=new Map<string,number>();
  for(const event of combat?.log??[])if(event.kind==='relic'&&event.detail)counts.set(event.detail,(counts.get(event.detail)??0)+1);
  return counts;
}
function reading(relic:Relic,lang:Lang,s:CombatState|undefined,count:number):Reading {
  const t=tr(lang);
  if(!s)return {state:'owned',mark:'',text:t('已持有','Owned')};
  const total=t('本战共触发 ','Activations this battle: ')+count+t(' 次','');
  const hourglass=relic.id==='refracting-hourglass',pot=relic.id==='pocket-crucible';
  const limit=hourglass?'turn':pot?'battle':relic.limit;
  if(limit){
    const spent=hourglass?s.hourglassTurn===s.turn:s.relicCharges[relic.id]===(limit==='turn'?s.turn:-1);
    const label=limit==='turn'?(spent?t('本回合已触发','Used this turn'):t('本回合待触发','Ready this turn')):
      (spent?t('本战已触发','Used this battle'):t('本战待触发','Ready this battle'));
    const materials=pot&&!spent?(s.crucibleMaterials??[]):[];
    const waiting=materials.length?t('待配对素材 ','Awaiting a match: ')+materials.map(card=>card.name[lang]).join(lang==='zh'?'、':', '):'';
    return {state:spent?'spent':'ready',mark:spent?'1/1':'0/1',text:[label,total,waiting].filter(Boolean).join(' · '),count};
  }
  if(relic.hook!=='passive')return {state:'count',mark:'×'+count,text:total,count};
  if(relic.id==='wide-belt'){
    const slots=(s.belt?.length??0)+'/'+beltCapacity(s.relics);
    return {state:'passive',mark:slots,text:t('已占腰带槽 ','Occupied belt slots: ')+slots};
  }
  return {state:'passive',mark:'',text:t('已装备','Equipped')};
}
function badge(relic:Relic,lang:Lang,read:Reading,first:boolean):string {
  const name=escape(relic.name[lang]),rules=escape(relic.description[lang]),value=escape(read.text);
  return `<button type="button" class="relic-badge" tabindex="${first?0:-1}" data-relic-badge="${relic.id}" data-relic-state="${read.state}" ${read.count===undefined?'':`data-relic-triggers="${read.count}"`} data-relic-name="${name}" data-relic-rule="${rules}" data-relic-read="${value}" aria-label="${name}" aria-description="${rules} · ${value}">${relicArt(relic.id)}<small data-relic-counter aria-hidden="true">${read.mark}</small></button>`;
}

/** scope identifies the collection if both a run HUD and a results panel are present. */
export function relicStrip(ids:readonly string[],lang:Lang,state?:CombatState,scope='run'):string {
  const t=tr(lang),counts=triggerCounts(state),known=ids.map(id=>relicCatalog.get(id)).filter((r):r is Relic=>!!r);
  const badges=known.map((relic,i)=>badge(relic,lang,reading(relic,lang,state,counts.get(relic.id)??0),i===0)).join('');
  return `<section class="relic-bar relic-strip" data-relic-strip="${escape(scope)}" aria-label="${t('持有遗物','Owned relics')}"><span class="relic-strip-label">${t('遗物','Relics')} <b>${known.length}</b></span><div data-relic-track>${badges}</div>
    <div role="tooltip" id="relic-tip-${escape(scope)}" data-relic-tip hidden><strong></strong><p></p><small></small></div></section>`;
}
function show(strip:HTMLElement,button?:HTMLButtonElement) {
  const tip=strip.querySelector<HTMLElement>('[data-relic-tip]')!;
  strip.querySelector('[aria-describedby]')?.removeAttribute('aria-describedby');
  tip.hidden=!button;
  if(!button){delete tip.dataset.relicFor;return;}
  const d=button.dataset;
  tip.dataset.relicFor=d.relicBadge;
  tip.querySelector('strong')!.textContent=d.relicName!;
  tip.querySelector('p')!.textContent=d.relicRule!;
  tip.querySelector('small')!.textContent=d.relicRead!;
  button.setAttribute('aria-describedby',tip.id);
}
export function syncRelicStrip(root:HTMLElement,state:CombatState,lang:Lang):void {
  const strip=root.querySelector<HTMLElement>('[data-relic-strip="run"]');
  if(!strip)return;
  const counts=triggerCounts(state);
  for(const button of strip.querySelectorAll<HTMLButtonElement>('[data-relic-badge]')){
    const relic=relicCatalog.get(button.dataset.relicBadge!);
    if(!relic)continue;
    const read=reading(relic,lang,state,counts.get(relic.id)??0);
    button.dataset.relicState=read.state;
    button.dataset.relicRead=read.text;
    if(read.count===undefined)delete button.dataset.relicTriggers;else button.dataset.relicTriggers=String(read.count);
    button.setAttribute('aria-description',relic.description[lang]+' · '+read.text);
    button.querySelector('[data-relic-counter]')!.textContent=read.mark;
    if(button.hasAttribute('aria-describedby'))show(strip,button);
  }
}

export function bindRelicStrip(root:HTMLElement):void {
  let pinned:string|undefined,shown:HTMLElement|undefined;
  let scope:string|undefined,left=0;
  const buttonAt=(target:EventTarget|null)=>target instanceof Element?target.closest<HTMLButtonElement>('[data-relic-badge]'):null;
  const dismiss=()=>{
    if(shown?.isConnected)show(shown);
    shown=undefined;pinned=undefined;
  };
  const reveal=(button:HTMLButtonElement)=>{
    const strip=button.closest<HTMLElement>('[data-relic-strip]')!;
    if(shown!==strip)dismiss();
    shown=strip;scope=strip.dataset.relicStrip;show(strip,button);
  };
  root.addEventListener('focusin',e=>{
    const button=buttonAt(e.target);
    if(button){
      const prior=button.parentElement?.querySelector<HTMLButtonElement>('[tabindex="0"]');
      if(prior&&prior!==button)prior.tabIndex=-1;
      button.tabIndex=0;pinned=undefined;reveal(button);
    }else if(!(e.target instanceof Element&&e.target.closest('[data-lang]')&&pinned))dismiss();
  });
  root.addEventListener('pointerover',e=>{
    if(e.pointerType==='touch')return;
    const button=buttonAt(e.target);
    if(button&&!pinned)reveal(button);
  });
  root.addEventListener('pointerout',e=>{
    if(pinned||!shown||e.pointerType==='touch')return;
    const next=e.relatedTarget;
    if(next instanceof Element && (buttonAt(next)||next.closest('[data-relic-tip]')))return;
    const focus=buttonAt(document.activeElement);
    if(focus)reveal(focus);else dismiss();
  });
  root.addEventListener('pointerdown',e=>{
    if(!buttonAt(e.target)&&!(e.target instanceof Element&&e.target.closest('[data-relic-tip],[data-lang]')))dismiss();
  });
  root.addEventListener('click',e=>{
    const button=buttonAt(e.target);
    if(!button)return;
    e.stopPropagation();
    if(shown?.contains(button)&&pinned===button.dataset.relicBadge){dismiss();return;}
    reveal(button);pinned=button.dataset.relicBadge;
  },true);
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&shown){dismiss();e.preventDefault();e.stopPropagation();return;}
    const button=buttonAt(e.target);
    if(button&&(e.key==='Enter'||e.key===' ')){e.stopPropagation();return;}
    if(!button||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    const badges=[...button.parentElement!.querySelectorAll<HTMLButtonElement>('[data-relic-badge]')],i=badges.indexOf(button);
    const next=e.key==='Home'?0:e.key==='End'?badges.length-1:i+(e.key==='ArrowLeft'?-1:1);
    e.preventDefault();e.stopPropagation();badges[Math.min(badges.length-1,Math.max(0,next))].focus();
  });
  root.addEventListener('scroll',e=>{
    if(!(e.target instanceof HTMLElement)||!e.target.matches('[data-relic-track]'))return;
    left=e.target.scrollLeft;scope=e.target.parentElement?.dataset.relicStrip;
  },true);
  // A committed action rebuilds the HUD. Restore inspection and horizontal position on the replacement strip.
  new MutationObserver(()=>{
    if(!scope)return;
    const strip=[...root.querySelectorAll<HTMLElement>('[data-relic-strip]')].find(el=>el.dataset.relicStrip===scope);
    if(!strip){dismiss();scope=undefined;left=0;return;}
    const track=strip.querySelector<HTMLElement>('[data-relic-track]')!;
    if(left)track.scrollLeft=left;
    if(!pinned){shown=undefined;return;}
    const button=[...track.querySelectorAll<HTMLButtonElement>('[data-relic-badge]')].find(el=>el.dataset.relicBadge===pinned);
    if(button){shown=strip;show(strip,button);}else dismiss();
  }).observe(root,{childList:true});
}
