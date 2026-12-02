import {canFuse} from '../engine/cards/fusion';
import {matchResonance,resonanceCatalog} from '../engine/cards/resonances';
import {scanResonances,type RadarPair} from '../engine/cards/resonanceRadar';
import type {Card} from '../engine/cards/types';
import type {ForgeChoice} from './forgeView';
import {escape,tr,type Lang} from './i18n';
import './forgeRadar.css';

export function pickRadarPair(deck:readonly Card[],choice:ForgeChoice,value:string):ForgeChoice {
  if(choice.mode!=='fuse'||!/^\d+:\d+$/.test(value)) return choice;
  const [base,catalyst]=value.split(':').map(Number),a=deck[base],b=deck[catalyst];
  if(!a||!b||base===catalyst||!canFuse(a,b)||!matchResonance(a,b)) return choice;
  return {...choice,base,catalyst};
}

const key=(p:RadarPair)=>p.base+':'+p.catalyst;
const pageSize=3;

export function forgeRadar(deck:readonly Card[],choice:ForgeChoice,lang:Lang):string {
  const t=tr(lang),{groups,representative,total}=scanResonances(deck);
  const title=t('共鸣雷达','Resonance radar');
  if(!groups.length) return `<aside class="forge-radar radar-empty" data-forge-radar><strong>${title}</strong><span>${t('当前牌组无可锻造的共鸣。','No resonance can be forged from this deck.')}</span></aside>`;
  const resonance=deck[choice.base]&&deck[choice.catalyst]&&matchResonance(deck[choice.base],deck[choice.catalyst]);
  const category=groups.find(g=>g.resonance===resonance)??groups[0];
  const current=category.pairs.findIndex(p=>representative[p.base]===representative[choice.base]&&representative[p.catalyst]===representative[choice.catalyst]);
  const page=Math.floor(Math.max(0,current)/pageSize),pages=Math.ceil(category.pairs.length/pageSize);
  const kinds=groups.map(g=>`<button type="button" data-radar-kind="${g.resonance}" data-radar-pick="${key(g.pairs[0])}" ${g===category?'aria-current="true"':''}>${escape(resonanceCatalog[g.resonance].name[lang])}<small>×${g.pairs.length}</small></button>`).join('');
  const end=Math.min((page+1)*pageSize,category.pairs.length);
  const material=(index:number)=>`<small>#${index+1}</small> ${escape(deck[index].name[lang])}`;
  const pairs=category.pairs.slice(page*pageSize,end).map((p,i)=>
    `<button type="button" class="radar-pair" data-radar-pick="${key(p)}" aria-pressed="${page*pageSize+i===current}">${material(p.base)} → ${material(p.catalyst)}</button>`).join('');
  function pageButton(target:number,label:string,sign:string) {
    const first=category.pairs[target*pageSize];
    return `<button type="button" class="radar-page" aria-label="${label}" data-radar-page="${sign}" ${first?'data-radar-pick="'+key(first)+'"':'disabled'}>${sign}</button>`;
  }
  return `<section class="forge-radar" data-forge-radar aria-label="${title}"><div class="radar-head"><strong>${title}</strong><small data-radar-count>${groups.length}/14 · ${total} ${t('组','pairs')}</small></div>
    <div class="radar-kinds" aria-label="${t('可锻造的共鸣','Available resonances')}">${kinds}</div>
    <div class="radar-recipes"><div class="radar-options">${pairs}</div>${pages>1?`<div class="radar-paging">${pageButton(page-1,t('上一页配方','Previous recipes'),'‹')}<small>${page+1}/${pages}</small>${pageButton(page+1,t('下一页配方','Next recipes'),'›')}</div>`:''}</div></section>`;
}

export function focusRadarPair(root:HTMLElement):void {
  const bar=root.querySelector<HTMLElement>('[data-forge-radar]');
  const pair=bar?.querySelector<HTMLElement>('.radar-pair[aria-pressed=true]');
  if(!bar||!pair) return;
  pair.focus({preventScroll:true});
  for(const button of [bar.querySelector<HTMLElement>('[data-radar-kind][aria-current=true]'),pair]){
    const strip=button?.parentElement;
    if(!button||!strip||strip.clientWidth>=strip.scrollWidth) continue;
    const rect=button.getBoundingClientRect(),bounds=strip.getBoundingClientRect();
    strip.scrollLeft+=Math.min(0,rect.left-bounds.left)+Math.max(0,rect.right-bounds.right);
  }
}
