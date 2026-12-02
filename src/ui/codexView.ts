import { modeRecords } from './puzzleView';
import { sigilList } from './handView';
import { cardBody,resonanceHall } from './resonanceView';
import { cardCatalog } from '../engine/cards/catalog';
import { rangeBadge } from './spatialView';
import { achievements } from '../engine/meta/achievements';
import { searchCodex, type CodexCategory } from '../engine/meta/codex';
import type { Profile, HistoryEntry } from '../engine/meta/profile';
import { heroCatalog } from '../engine/heroes';
import { escape, tr, type Lang } from './i18n';
import { icon } from './runes';
import './codex.css';

export const codexTabs=['codex','achievements','history','daily','resonances','modes'] as const;
export type CodexTab = (typeof codexTabs)[number];
export const codexCategories=['all','card','relic','sigil','reaction','enemy','resonance','charm'] as const;
const names = {
  codex:{zh:'图鉴',en:'Codex'}, achievements:{zh:'成就',en:'Achievements'}, history:{zh:'远征记录',en:'History'}, daily:{zh:'每日榜',en:'Daily bests'},
  modes:{zh:'残局与星塔',en:'Puzzles & tower'},resonances:{zh:'融合共鸣谱 & 神牌名人堂',en:'Resonance recipes & Mythic hall'},resonance:{zh:'融合共鸣',en:'Resonances'},
  charm:{zh:'战术符石',en:'Tactical charms'},all:{zh:'全部分类',en:'All categories'},card:{zh:'卡牌',en:'Cards'},relic:{zh:'遗物',en:'Relics'},sigil:{zh:'印记',en:'Sigils'},reaction:{zh:'元素反应',en:'Reactions'},enemy:{zh:'敌人',en:'Enemies'},
};
function encyclopedia(profile:Profile,lang:Lang,query:string,category:CodexCategory|'all'):string {
  const t=tr(lang),seen=new Set(profile.discovered);
  const entries=searchCodex(query,category==='all'?undefined:category);
  return `<div class="codex-filters"><label>${t('搜索图鉴','Search codex')}<input data-codex-search type="search" placeholder="${t('输入中文或英文','Chinese or English')}" value="${escape(query)}"></label>
    <label>${t('分类','Category')}<select data-codex-category>${codexCategories.map(key=>`<option value="${key}" ${key===category?'selected':''}>${names[key][lang]}</option>`).join('')}</select></label></div>
    <div data-codex-results><small class="codex-count" role="status">${entries.length} ${t('项','entries')} · ${entries.filter(e=>seen.has(e.key)).length} ${t('已发现','discovered')}</small>
    <div class="codex-entries">${entries.length ? entries.map(e=>{
      const card=e.category==='card'?cardCatalog.get(e.id):undefined;
      return `<details ${card?'data-school="'+card.hero+'" ':''}data-entry="${escape(e.key)}"><summary><span class="discovery-dot ${seen.has(e.key)?'seen':''}" aria-hidden="true"></span><strong>${escape(e.name[lang])}</strong>${card ? rangeBadge(card,lang) : ''}<small>${names[e.category][lang]} · ${seen.has(e.key)?t('已发现','Discovered'):t('未发现','Undiscovered')}</small></summary><p>${card?cardBody(card,lang)+sigilList(card,lang):escape(e.description[lang])}</p></details>`;}).join('') : `<p>${t('没有匹配的条目。','No matching entries.')}</p>`}</div></div>`;
}
function achievementWall(profile:Profile,lang:Lang):string {
  const t=tr(lang);
  return `<p class="codex-count">${profile.achievements.length} / ${achievements.length} ${t('已解锁','unlocked')}</p><div class="award-grid">${achievements.map(a=>{
    const unlocked=profile.achievements.includes(a.id);
    return `<article data-achievement="${escape(a.id)}" class="${unlocked?'unlocked':''}"><span aria-hidden="true">${unlocked?'✦':'◇'}</span><div><h3>${escape(a.name[lang])}</h3><small>${unlocked?t('已解锁','Unlocked'):t('待解锁','Locked')}</small><p>${escape(a.description[lang])}</p></div></article>`;
  }).join('')}</div>`;
}
function ledger(entries:HistoryEntry[],lang:Lang,daily:boolean):string {
  const t=tr(lang);
  if(!entries.length) return `<p class="ledger-empty">${daily?t('完成每日挑战后，最高成绩会记录在这里。','Finish a daily challenge to record your best score here.'):t('完成远征后，可在此查看战绩。','Finish an expedition to see its result here.')}</p>`;
  const sorted=daily?[...entries].sort((a,b)=>(b.dailyDate??'').localeCompare(a.dailyDate??'')||b.score-a.score):entries;
  const scoring=t('每间房 100 分，加剩余金币和生命 ×2。远征获胜另得 1,000 分。','Each room scores 100, plus remaining gold and twice your HP. Completing a victorious expedition adds 1,000.');
  return `<p class="codex-count">${daily?t('每日保留最高分。','Highest completed score per day. '):''}${scoring}${daily?'':t('每级进阶再加 100 分。',' Each ascension level adds 100.')}</p><div class="ledger-scroll"><table class="ledger"><caption class="visually-hidden">${daily?names.daily[lang]:names.history[lang]}</caption><thead><tr><th>${daily?t('日期','Date'):t('种子','Seed')}</th><th>${t('英雄','Hero')}</th><th>${t('战绩','Outcome')}</th><th>${t('进度','Progress')}</th><th>${t('分数','Score')}</th></tr></thead><tbody>${sorted.map(e=>`<tr><td>${escape(daily?e.dailyDate??'':String(e.seed))}</td><td>${escape(heroCatalog[e.hero].name[lang])}<small>${e.dailyDate?t('每日挑战','Daily'):t('进阶','Ascension')+' '+e.ascension}</small></td><td>${e.outcome==='victory'?(e.act===4?t('真结局','True ending'):t('胜利','Victory')):t('落败','Defeat')}</td><td>${t('第','Act ')}${e.act}${t('幕','')} · ${e.rooms} ${t('房间','rooms')}</td><td>${e.score}</td></tr>`).join('')}</tbody></table></div>`;
}
export function codexView(profile:Profile,lang:Lang,tab:CodexTab='codex',query='',category:CodexCategory|'all'='all'):string {
  const t=tr(lang);
  const badge=profile.achievements.includes('riftfall') ? `<div class="rift-badge" data-true-ending-badge><span aria-hidden="true">✦</span><b>${t('裂隙归寂','Riftfall')}</b><small>${t('真结局徽章','True ending badge')}</small></div>` : '';
  const body=tab==='modes'?modeRecords(profile,lang):tab==='codex'?encyclopedia(profile,lang,query,category):tab==='resonances'?resonanceHall(profile,lang):tab==='achievements'?achievementWall(profile,lang):ledger(tab==='daily'?profile.dailyBest:profile.history,lang,tab==='daily');
  return `<dialog class="pile-dialog codex-dialog" aria-labelledby="codex-title"><div class="section-head"><h2 id="codex-title">${icon('book')}${t('远征手册','Expedition journal')}</h2><div class="journal-tools"><button data-book-lang aria-label="${t('切换语言','Switch language')}">中 / EN</button><button data-close aria-label="${t('关闭','Close')}">${icon('close')}</button></div></div>
    ${badge}<nav class="tabs codex-tabs" aria-label="${t('手册章节','Journal sections')}">${codexTabs.map(key=>`<button data-codex-tab="${key}" aria-pressed="${key===tab}">${names[key][lang]}</button>`).join('')}</nav>${body}</dialog>`;
}
