import { cardCatalog } from '../engine/cards/catalog';
import { isCharmId } from '../engine/charms/catalog';
import { achievements } from '../engine/meta/achievements';
import { codexEntries, searchCodex, type CodexEntry, type CodexCategory } from '../engine/meta/codex';
import type { Profile } from '../engine/meta/profile';
import { achievementArt } from './achievementArt';
import { cardArt } from './cardArt';
import { charmArt } from './charmBelt';
import { printedCost, sigilList } from './handView';
import { escape, tr, type Lang } from './i18n';
import { impactArt } from './impactArt';
import { relicArt } from './relicArt';
import { cardBody } from './resonanceView';
import { icon, tokenArt } from './runes';
import { rangeBadge } from './spatialView';

export const codexCategories=['all','card','relic','sigil','reaction','enemy','resonance','charm'] as const;
export const codexStatuses=['all','seen','unseen'] as const;
export type CodexStatus=(typeof codexStatuses)[number];
type Category=CodexCategory|'all';
const names={
  all:{zh:'全部分类',en:'All categories'},card:{zh:'卡牌',en:'Cards'},relic:{zh:'遗物',en:'Relics'},
  sigil:{zh:'印记',en:'Sigils'},reaction:{zh:'元素反应',en:'Reactions'},enemy:{zh:'敌人',en:'Enemies'},
  resonance:{zh:'融合共鸣',en:'Resonances'},charm:{zh:'战术符石',en:'Tactical charms'},
};
function discoveryText(seen:boolean,awards:boolean,lang:Lang):string {
  const t=tr(lang);
  if(awards) return seen?t('已解锁','Unlocked'):t('待解锁','Locked');
  return seen?t('已发现','Discovered'):t('未发现','Undiscovered');
}

export function collectionFilters(lang:Lang,awards:boolean,query:string,category:Category,status:CodexStatus):string {
  const t=tr(lang);
  const categories=codexCategories.map(key=>`<option value="${key}" ${key===category?'selected':''}>${names[key][lang]}</option>`).join('');
  const statuses=codexStatuses.map(key=>`<option value="${key}" ${key===status?'selected':''}>${key==='all'?t('全部状态','Any status'):discoveryText(key==='seen',awards,lang)}</option>`).join('');
  return `<div class="codex-filters" data-collection="${awards?'awards':'entries'}"><label>${awards?t('搜索成就','Search achievements'):t('搜索图鉴','Search codex')}<input data-codex-search type="search" placeholder="${t('输入中文或英文','Chinese or English')}" value="${escape(query)}"></label>
    ${awards?'':`<label>${t('分类','Category')}<select data-codex-category>${categories}</select></label>`}
    <label>${awards?t('解锁进度','Unlock state'):t('发现进度','Discovery')}<select data-codex-status>${statuses}</select></label></div>`;
}

function entryArt(entry:CodexEntry):string {
  switch(entry.category){
    case 'card': return cardArt(cardCatalog.get(entry.id)!);
    case 'enemy': return tokenArt(entry.id,false);
    case 'charm': return isCharmId(entry.id)?charmArt(entry.id):'';
    case 'relic': return relicArt(entry.id);
    case 'reaction': return impactArt(entry.id);
    case 'sigil': return icon('rune');
    case 'resonance': return icon('brand');
  }
}
function matchesStatus(seen:boolean,status:CodexStatus):boolean {
  return status==='all'||(status==='seen')===seen;
}
function entryTile(e:CodexEntry,seen:boolean,lang:Lang):string {
  const card=e.category==='card'?cardCatalog.get(e.id):undefined;
  const badge=card?rangeBadge(card,lang):'';
  const cost=card?`<span class="codex-cost">${printedCost(card)} ${tr(lang)('费','Energy')}</span>`:'';
  return `<details ${card?'data-school="'+card.hero+'" ':''}data-entry="${e.key}" data-discovery="${seen?'seen':'unseen'}"><summary><span class="codex-print" data-codex-art="${e.category}">${entryArt(e)}</span><span class="codex-caption"><strong>${escape(e.name[lang])}</strong><small><i class="discovery-dot ${seen?'seen':''}" aria-hidden="true"></i>${names[e.category][lang]} · ${discoveryText(seen,false,lang)}</small>
    ${card?`<span class="codex-card-meta">${cost}${badge}</span>`:''}</span><span class="codex-chevron" aria-hidden="true">⌄</span></summary><p>${card?cardBody(card,lang)+sigilList(card,lang):escape(e.description[lang])}</p></details>`;
}

type CollectionTab='codex'|'achievements';
const byKey=new Map(codexEntries.map(entry=>[entry.key,entry]));
const awardById=new Map(achievements.map(award=>[award.id,award]));
const fold=(value:string)=>value.normalize('NFKC').toLowerCase();
const awardIndex=achievements.map(a=>({id:a.id,text:fold([a.id,a.name.en,a.name.zh,a.description.en,a.description.zh].join(' '))}));
export const collectionPageSize=24;

export function collectionMatches(profile:Profile,lang:Lang,tab:CollectionTab,query:string,category:Category,status:CodexStatus) {
  const t=tr(lang);
  if(tab==='achievements'){
    const terms=fold(query).trim().split(/\s+/).filter(Boolean);
    const keys=awardIndex.filter(a=>matchesStatus(profile.achievements.includes(a.id),status)&&terms.every(term=>a.text.includes(term))).map(a=>a.id);
    return {keys, count:`${profile.achievements.length} / ${achievements.length} ${t('已解锁','unlocked')} · ${keys.length} ${t('项','entries')}`};
  }
  const seen=new Set(profile.discovered);
  const entries=searchCodex(query,category==='all'?undefined:category).filter(e=>matchesStatus(seen.has(e.key),status));
  return {keys:entries.map(e=>e.key),count:`${entries.length} ${t('项','entries')} · ${entries.filter(e=>seen.has(e.key)).length} ${t('已发现','discovered')}`};
}

export function collectionRow(profile:Profile,lang:Lang,tab:CollectionTab,id:string):string {
  if(tab==='codex')return entryTile(byKey.get(id)!,profile.discovered.includes(id),lang);
  const a=awardById.get(id)!,unlocked=profile.achievements.includes(a.id);
  return `<article data-achievement="${a.id}" class="${unlocked?'unlocked':''}">${achievementArt(a.id,unlocked)}<div><h3>${escape(a.name[lang])}</h3><small>${discoveryText(unlocked,true,lang)}</small><p>${escape(a.description[lang])}</p></div></article>`;
}

export function visibleKeys(keys:string[],limit:number):string[] {
  // Small filtered collections, including a complete hero school, fit in a single batch.
  return keys.length<=40?keys:keys.slice(0,limit);
}
export function moreText(shown:number,total:number,lang:Lang):string {
  return lang==='zh'?`显示更多（已显示 ${shown} / ${total}）`:`Show more (${shown} of ${total} shown)`;
}
export function codexResults(profile:Profile,lang:Lang,tab:CollectionTab,query='',category:Category='all',status:CodexStatus='all',limit=collectionPageSize):string {
  const t=tr(lang),{keys,count}=collectionMatches(profile,lang,tab,query,category,status);
  const visible=visibleKeys(keys,limit);
  const rows=visible.map(key=>collectionRow(profile,lang,tab,key)).join('');
  return `<div data-codex-results="${tab}"><small class="codex-count" role="status">${count}</small>
    <div data-collection-list class="${tab==='achievements'?'award-grid':'codex-entries codex-gallery'}">${rows}<p class="collection-empty" ${keys.length?'hidden':''}>${t('没有匹配的条目。','No matching entries.')}</p></div>
    <button type="button" data-codex-more ${visible.length===keys.length?'hidden':''}>${moreText(visible.length,keys.length,lang)}</button></div>`;
}
