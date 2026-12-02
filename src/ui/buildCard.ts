import { cardCatalog } from '../engine/cards/catalog';
import { resonanceCatalog } from '../engine/cards/resonances';
import { sigils } from '../engine/cards/sigils';
import type { Card } from '../engine/cards/types';
import { heroCatalog } from '../engine/heroes';
import { relicCatalog } from '../engine/relics/catalog';
import { endingStats } from '../engine/run/runEnding';
import { towerFloor,type RunState } from '../engine/run/runState';
import { cardArt } from './cardArt';
import { printedCost } from './handView';
import { escape,tr,type Lang } from './i18n';
import { pileRows } from './pileDialog';
import { relicStrip } from './relicStrip';
import { resonanceTerm } from './resonanceView';
import { rangeBadge } from './spatialView';
import './buildCard.css';

const coreLimit=3;
const permanent=(run:RunState)=>run.deck.filter(c=>!c.temporary);
export function coreCards(deck:readonly Card[]):Card[] {
  // Within a tier use the existing deck order, including distinct upgrades or imprints of the same card.
  const fused=deck.filter(c=>c.fusedFrom&&!c.temporary);
  return [...fused.filter(c=>c.mythic),...fused.filter(c=>!c.mythic)].slice(0,coreLimit);
}
function outcome(run:RunState,lang:Lang):string {
  const t=tr(lang);
  if(run.tower)return run.tower.retired?t('星塔退隐','Tower retirement'):t('星塔陨落','Tower defeat');
  if(run.phase==='defeat')return t('远征陨落','Defeat');
  return run.act===4?t('真结局 · 裂隙归寂','True ending · Riftfall'):t('三幕胜利','Victory');
}
const separator=(lang:Lang)=>lang==='zh'?'、':', ';
function coreLine(card:Card,lang:Lang):string {
  const name=(card.mythic?'★ ':'')+card.name[lang];
  const marks=card.sigils.map(id=>sigils[id].name[lang]);
  const mechanics=[card.resonance?resonanceCatalog[card.resonance].name[lang]:'',...marks].filter(Boolean);
  return name+(mechanics.length?' ['+mechanics.join(' / ')+']':'');
}

export function buildReport(run:RunState,lang:Lang):string {
  const t=tr(lang),s=endingStats(run),deck=permanent(run),cores=coreCards(deck);
  const names=run.relics.map(id=>relicCatalog.get(id)?.name[lang]??id);
  const context=run.daily?t('每日挑战 ','Daily ')+run.daily.date:run.custom?t('自定义远征','Custom expedition'):'';
  const tower=run.tower?t('星塔第 '+towerFloor(run)+' 层','Tower floor '+towerFloor(run)):'';
  const defeats=s.defeated;
  const observed=(n:number)=>((defeats?.partial)?'≥':'')+n;
  const ledger=defeats?t('击败 '+observed(defeats.enemies)+' 名敌人（含 '+observed(defeats.bosses)+' 名首领）',
    observed(defeats.enemies)+' enemies defeated (including '+observed(defeats.bosses)+' bosses)'):t('击败数未记录','Defeats unrecorded');
  return [
    [t('弈界牌阵','RuneDeck'),outcome(run,lang),heroCatalog[run.hero].name[lang]].join(' · '),
    [context,t('进阶 ','Ascension ')+run.ascension,t('种子 ','Seed ')+s.seed,t('第 '+s.act+' 幕','Act '+s.act),tower,t(s.rooms+' 间房',s.rooms+' rooms')].filter(Boolean).join(' · '),
    [ledger,t('生命 ','HP ')+run.hp+'/'+run.maxHp,t('金币 ','Gold ')+run.gold].join(' · '),
    t('牌组 '+deck.length+' 张，融合 '+s.fusions+' 张，传奇 '+deck.filter(c=>c.mythic).length+' 张',
      'Deck '+deck.length+' · Fused '+s.fusions+' · Mythic '+deck.filter(c=>c.mythic).length),
    t('核心 · ','Core · ')+(cores.length?cores.map(c=>coreLine(c,lang)).join(' | '):t('无融合牌','No fused cards')),
    t('遗物 ','Relics ')+names.length+(names.length?' · '+names.join(separator(lang)):''),
  ].join('\n');
}

function coreTile(c:Card,lang:Lang,relics:readonly string[]):string {
  const t=tr(lang),material=c.fusedFrom!.map(id=>cardCatalog.get(id)?.name[lang]??id).join(' + ');
  return `<article data-build-core="${escape(c.id)}" class="build-core ${c.mythic?'mythic-panel':'fused-core'}">
    ${cardArt(c)}<div class="build-core-caption"><small>${c.mythic?t('传奇','Mythic'):t('融合','Fused')} · ${printedCost(c)} ${t('费','Energy')}</small><h4>${escape(c.name[lang])}</h4><small>${escape(material)}</small></div>
    <div class="build-core-rules">${rangeBadge(c,lang,relics)} ${resonanceTerm(c,lang,true)}
    <span class="build-imprints" data-build-sigils>${c.sigils.map(id=>`<span data-build-sigil="${id}" title="${escape(sigils[id].description[lang])}">✧ ${escape(sigils[id].name[lang])}</span>`).join(' ')||t('无印记','No sigils')}</span></div></article>`;
}
export function buildCard(run:RunState,lang:Lang):string {
  const t=tr(lang),deck=permanent(run),cores=coreCards(deck),fusions=deck.filter(c=>c.fusedFrom).length;
  const key=[run.seed,run.journalId,run.hero,run.phase,run.act,run.tower?.cycle,run.tower?.rooms,run.custom!==undefined].join('-');
  return `<section class="build-card" data-build-card="${key}" data-build-lang="${lang}" aria-labelledby="build-title">
    <div class="build-heading"><h2 id="build-title">${t('最终构筑','Final build')}</h2><button type="button" data-copy-report>${t('复制本局战报','Copy battle report')}</button></div>
    <p class="build-copy-status" data-build-copy-status role="status"></p>
    <label class="build-fallback" data-build-fallback hidden>${t('战报纯文本','Plain-text report')}<textarea data-build-report readonly rows="6" spellcheck="false">${escape(buildReport(run,lang))}</textarea></label>
    <h3>${t('融合核心','Fusion core')}${fusions?` <small>${cores.length} / ${fusions}</small>`:''}</h3>
    ${cores.length?`<div class="build-cores">${cores.map(c=>coreTile(c,lang,run.relics)).join('')}</div>`:`<p class="build-empty" data-empty-core>${t('本局最终牌组中没有融合牌。','There are no fused cards in this final deck.')}</p>`}
    ${relicStrip(run.relics,lang,undefined,'ending')}
    <details class="build-deck" data-build-deck><summary>${t('完整牌组','Full deck')} <b>${deck.length}</b></summary><div class="pile-list" tabindex="0" role="region" aria-label="${t('最终牌组详情','Final deck details')}">${pileRows(deck,lang,run.relics)}</div></details></section>`;
}

export function bindBuildReport(root:HTMLElement):void {
  let owner:string|undefined,expanded=false,fallback=false;
  let request=0;
  const feedback=(panel:HTMLElement,copied:boolean)=>{
    const t=tr(panel.dataset.buildLang==='en'?'en':'zh');
    const message=panel.querySelector<HTMLElement>('[data-build-copy-status]')!;
    panel.querySelector<HTMLElement>('[data-build-fallback]')!.hidden=copied;
    message.textContent=copied?t('战报已复制。','Report copied.'):t('请选择下方战报，用 ⌘C、Ctrl+C 或系统的“复制”保存。','Select the report below and press ⌘C or Ctrl+C, or use your device’s Copy command.');
  };
  root.addEventListener('toggle',event=>{
    const deck=event.target;
    if(!(deck instanceof HTMLDetailsElement)||!deck.hasAttribute('data-build-deck'))return;
    owner=deck.closest<HTMLElement>('[data-build-card]')?.dataset.buildCard;expanded=deck.open;
  },true);
  root.addEventListener('click',async(event)=>{
    const button=event.target instanceof Element?event.target.closest('[data-copy-report]'):null;
    const panel=button?.closest<HTMLElement>('[data-build-card]');
    if(!panel)return;
    const text=panel.querySelector<HTMLTextAreaElement>('[data-build-report]')!;
    const token=++request;
    let copied=false;
    try {
      if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text.value);copied=true;}
    }catch{/* The selected field supports the platform's own Copy command. */}
    if(token!==request||!panel.isConnected)return;
    owner=panel.dataset.buildCard;fallback=!copied;
    feedback(panel,copied);
    if(!copied){text.focus();text.select();}
  });
  new MutationObserver(()=>{
    const panel=root.querySelector<HTMLElement>('[data-build-card]');
    if(!panel||panel.dataset.buildCard!==owner){owner=panel?.dataset.buildCard;expanded=false;fallback=false;return;}
    const deck=panel.querySelector<HTMLDetailsElement>('[data-build-deck]')!;
    deck.open=expanded;
    if(fallback)feedback(panel,false);
  }).observe(root,{childList:true});
}
