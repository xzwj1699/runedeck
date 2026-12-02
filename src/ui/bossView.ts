import { astralPlays } from '../engine/combat/bosses/astral';
import { openingFloor } from '../engine/combat/bosses/openingWard';
import { sovereignForecast } from '../engine/combat/bosses/sovereign';
import { stoneDirectMultiplier } from '../engine/combat/bosses/stone';
import type { CombatState } from '../engine/combat/state';
import type { Unit } from '../engine/types';
import { escape, tr, type Lang } from './i18n';
import { coord } from './intentView';
import { icon, tokenArt } from './runes';

import { bossLaws } from './bossLaws';

export function polarityName(p:Unit['polarity'],lang:Lang):string {
  const t=tr(lang);
  return p==='FIRE'?t('赤阳 · 火','Solar · Fire'):t('玄阴 · 冰','Lunar · Frost');
}

function wardText(state:CombatState,boss:Unit,lang:Lang):string {
  const floor=openingFloor(state,boss) || (boss.templateId==='rift-sovereign'?sovereignForecast(state,boss).floor:0);
  return floor ? tr(lang)('本回合生命下限 '+floor,'HP floor this turn '+floor) : '';
}

function liveLaw(state:CombatState,boss:Unit,lang:Lang):string {
  const t=tr(lang);
  if(boss.templateId==='monolith-warden') return stoneDirectMultiplier(state,boss)<1?t('岩壳完整','Shell intact'):t('岩壳已破','Shell open');
  if(boss.templateId==='twin-crucible') {
    const charge=boss.charge??0;
    return polarityName(boss.polarity,lang)+' · '+t('蓄能','Charge')+' '+charge+'/3 <span class="charge-pips" data-core-charge aria-hidden="true">'+[1,2,3].map(i=>'<i data-filled="'+(i<=charge)+'"></i>').join('')+'</span>';
  }
  if(boss.templateId==='astral-grandmaster'){
    const reply=t('棋手回应','Gambit reply')+' '+astralPlays(state)%5+'/5';
    return state.starPowerTurn===state.turn ? reply+' · '+t('天元之力 · 主动伤害 +4','Star power · active damage +4') : reply;
  }
  if(boss.templateId==='chain-warden') return boss.lockedRow===undefined?t('无锁行','No row shackled'):t('锁定第 '+(boss.lockedRow+1)+' 行','Row '+(boss.lockedRow+1)+' shackled');
  if(boss.templateId==='voltaic-loom') return boss.circuitNode?t('节点','Junction')+' '+coord(boss.circuitNode)+' · '+t('蓄能','Charge')+' '+(boss.charge??0)+'/2':t('铜网断路','Circuit broken');
  if(boss.templateId==='chrono-maw') return boss.timeRift?t('时砂裂隙','Time rift')+' '+coord(boss.timeRift):'';
  const law=sovereignForecast(state,boss);
  return law.claimed?t('星盘已锁','Astrolabe locked'):t('本回合剩余额度','HP budget remaining')+' '+law.remaining;
}

export function bossIntro(state:CombatState,boss:Unit,lang:Lang):string {
  const law=bossLaws[boss.templateId],t=tr(lang);
  if(!law) return '';
  const ward=wardText(state,boss,lang);
  return `<section class="boss-intro" data-boss-intro="${escape(boss.templateId)}" aria-label="${t('首领登场','Boss entrance')}"><div class="boss-portrait">${tokenArt(boss.templateId,false)}</div><div><small>${t('首领登场','Boss entrance')} · ${law.name[lang]}</small><h2>${escape(boss.name[lang])}</h2><p>${law.counter[lang]}</p>${ward?'<small>'+ward+'</small>':''}</div></section>`;
}

export function bossLawView(state:CombatState,boss:Unit,lang:Lang):string {
  const law=bossLaws[boss.templateId],t=tr(lang);
  if(!law) return '';
  const ward=wardText(state,boss,lang);
  return `<section class="boss-law" data-boss-law="${escape(boss.templateId)}"><div class="boss-health"><span>${icon('heart')} ${boss.hp} / ${boss.maxHp}</span><div role="meter" aria-label="${escape(boss.name[lang])}" aria-valuenow="${boss.hp}" aria-valuemin="0" aria-valuemax="${boss.maxHp}"><i style="width:${100*boss.hp/boss.maxHp}%"></i></div></div>
    <div class="law-control"><button type="button" class="law-trigger" data-law-trigger aria-expanded="false" aria-controls="boss-law-text">${icon('rune')}${t('法则','Law')} · ${law.name[lang]}</button><small class="law-live">${liveLaw(state,boss,lang)}${ward?' · '+ward:''}</small></div>
    <div id="boss-law-text" data-law-text hidden><strong>${law.counter[lang]}</strong><p>${law.rule[lang]}</p>${ward?'<small>'+ward+'</small>':''}</div></section>`;
}

/** Focus and hover disclose the same rule. A tap or keyboard activation can pin it open. */
export function bindBossLaws(root:HTMLElement):void {
  let pinned:Element|null=null;
  const trigger=(target:EventTarget|null)=>target instanceof Element?target.closest<HTMLElement>('[data-law-trigger]'):null;
  function show(button:HTMLElement,on:boolean) {
    const text=button.closest('[data-boss-law]')?.querySelector<HTMLElement>('[data-law-text]');
    if(!text) return;
    button.setAttribute('aria-expanded',String(on));
    text.hidden=!on;
  }
  root.addEventListener('focusin',event=>{const button=trigger(event.target);if(button) show(button,true);});
  root.addEventListener('focusout',event=>{const button=trigger(event.target);if(button && pinned!==button) show(button,false);});
  root.addEventListener('pointerover',event=>{const button=trigger(event.target);if(button && event.pointerType!=='touch') show(button,true);});
  root.addEventListener('pointerout',event=>{const button=trigger(event.target);if(button && !button.contains(event.relatedTarget as Node|null) && pinned!==button && button!==document.activeElement) show(button,false);});
  root.addEventListener('click',event=>{
    const button=trigger(event.target);
    if(!button) return;
    pinned=pinned===button?null:button;
    show(button,!!pinned);
  });
  root.addEventListener('keydown',event=>{
    const button=trigger(event.target);
    if(button && event.key==='Escape'){pinned=null;show(button,false);}
  });
}
