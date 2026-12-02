import { afterimageRule } from './afterimageView';
import { rangeBadge } from './spatialView';
import { challengeSetup, type HeroChallenge } from './challengeView';
import { heroCatalog, heroes, type HeroDef } from '../engine/heroes';
import { relicCatalog } from '../engine/relics/catalog';
import type { Profile } from '../engine/meta/profile';
import { cardArt } from './cardArt';
import './heroGallery.css';
import type { HeroId } from '../engine/cards/types';
import { escape, tr, type Lang } from './i18n';
import { icon, tokenArt } from './runes';

type Career = Pick<Profile, 'history' | 'ascension'>;
const schools = {
  vanguard: { role: {zh:'位移控场',en:'Position control'}, core:['shove','slam'] },
  elementalist: { role: {zh:'元素反应',en:'Elemental reactions'}, core:['ember-stitch','rime-stitch'] },
  artificer: { role: {zh:'机关构筑',en:'Construct engine'}, core:['hand-turret','charge-key'] },
  chronoblade: { role: {zh:'回溯连击',en:'Rewind combos'}, core:['inscribe-moment','rewind-guard'] },
} satisfies Record<HeroId,{ role:Record<Lang,string>; core:string[] }>;

function heroChoice(hero:HeroDef, chosen:boolean, lang:Lang, career?:Career):string {
  const t=tr(lang), school=schools[hero.id];
  const wins=career?.history.filter(entry=>entry.hero===hero.id && entry.outcome==='victory').length ?? 0;
  const deck=hero.starterDeck();
  const cards=school.core.map(id=>deck.find(card=>card.id===id)!).map(card=>
    `<span class="hero-core-card" data-core-card="${card.id}" title="${escape(card.description[lang])}">${cardArt(card)}<span>${escape(card.name[lang])}</span></span>`).join('');
  return `<label class="hero-choice ${hero.id}" data-chosen="${chosen}"><input type="radio" name="hero" data-hero="${hero.id}" ${chosen?'checked':''}>
    <span class="portrait-art">${tokenArt(hero.id,true)}</span><strong>${escape(hero.name[lang])}</strong><span class="hero-role">${school.role[lang]}</span>
    <small class="hero-career">♥ ${hero.maxHp} · ${t('胜场','Wins')} ${wins} · ${t('已解锁','Unlocked')} A${career?.ascension[hero.id] ?? 0}</small>
    <span class="hero-cores" aria-label="${t('初始核心牌','Starting core cards')}">${cards}</span></label>`;
}

export function heroView(id: HeroId,lang: Lang, options?:HeroChallenge, career?:Career): string {
  const t = tr(lang), hero = heroCatalog[id], relic = relicCatalog.get(hero.starterRelic)!;
  const deck = hero.starterDeck();
  const unique = [...new Map(deck.map(c=>[c.id,c])).values()];
  return `<div class="encounter-head"><div><p class="act-line"><span></span>${t('远征准备','Expedition setup')}</p><h1>${t('选择英雄','Choose a hero')}</h1></div></div>
    <fieldset class="hero-choices"><legend class="visually-hidden">${t('英雄','Hero')}</legend>${heroes.map(h=>heroChoice(h,h.id===id,lang,career)).join('')}</fieldset>
    <section class="panel hero-details" aria-live="polite"><div><h2>${escape(hero.name[lang])}</h2><p>${escape(hero.lore[lang])}</p><h3>${icon('rune')}${t('初始遗物','Starting relic')}</h3><strong>${escape(relic.name[lang])}</strong><p>${escape(relic.description[lang])}</p>${id==='chronoblade'?`<details class="hero-time-rule"><summary>${t('残影与回溯','Afterimages and rewind')}</summary><p>${afterimageRule(lang)}</p></details>`:''}</div><div><h3>${icon('deck')}${t('初始牌组','Starting deck')} · ${deck.length}</h3><div class="loadout-cards">${unique.map(c=>`<details><summary>${escape(c.name[lang])} ×${deck.filter(other=>other.id===c.id).length} ${rangeBadge(c,lang)}</summary><small>${c.cost} ${t('能量','Energy')} · ${escape(c.description[lang])}</small></details>`).join('')}</div></div></section>
    ${options ? challengeSetup(options,lang) : ''}<footer><button data-back-title>${t('返回','Back')}</button><button class="primary" data-start>${t('以','Play as ')}${escape(hero.name[lang])}${t('出发','')} ${icon('arrow')}</button></footer>`;
}
