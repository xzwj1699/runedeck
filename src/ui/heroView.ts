import { afterimageRule } from './afterimageView';
import { rangeBadge } from './spatialView';
import { challengeSetup, type HeroChallenge } from './challengeView';
import { heroCatalog, heroes } from '../engine/heroes';
import { relicCatalog } from '../engine/relics/catalog';
import type { HeroId } from '../engine/cards/types';
import { escape, tr, type Lang } from './i18n';
import { icon, tokenArt } from './runes';

export function heroView(id: HeroId,lang: Lang, options?:HeroChallenge): string {
  const t = tr(lang), hero = heroCatalog[id], relic = relicCatalog.get(hero.starterRelic)!;
  const deck = hero.starterDeck();
  const unique = [...new Map(deck.map(c=>[c.id,c])).values()];
  return `<div class="encounter-head"><div><p class="act-line"><span></span>${t('远征准备','Expedition setup')}</p><h1>${t('选择英雄','Choose a hero')}</h1></div></div>
    <fieldset class="hero-choices"><legend class="visually-hidden">${t('英雄','Hero')}</legend>${heroes.map(h=>`<label class="hero-choice ${h.id}" data-chosen="${h.id===id}"><input type="radio" name="hero" data-hero="${h.id}" ${h.id===id?'checked':''}><span class="portrait-art">${tokenArt(h.id,true)}</span><strong>${escape(h.name[lang])}</strong><small>♥ ${h.maxHp}</small></label>`).join('')}</fieldset>
    <section class="panel hero-details" aria-live="polite"><div><h2>${escape(hero.name[lang])}</h2><p>${escape(hero.lore[lang])}</p><h3>${icon('rune')}${t('初始遗物','Starting relic')}</h3><strong>${escape(relic.name[lang])}</strong><p>${escape(relic.description[lang])}</p>${id==='chronoblade'?`<details class="hero-time-rule"><summary>${t('残影与回溯','Afterimages and rewind')}</summary><p>${afterimageRule(lang)}</p></details>`:''}</div><div><h3>${icon('deck')}${t('初始牌组','Starting deck')} · ${deck.length}</h3><div class="loadout-cards">${unique.map(c=>`<details><summary>${escape(c.name[lang])} ×${deck.filter(other=>other.id===c.id).length} ${rangeBadge(c,lang)}</summary><small>${c.cost} ${t('能量','Energy')} · ${escape(c.description[lang])}</small></details>`).join('')}</div></div></section>
    ${options ? challengeSetup(options,lang) : ''}<footer><button data-back-title>${t('返回','Back')}</button><button class="primary" data-start>${t('以','Play as ')}${escape(hero.name[lang])}${t('出发','')} ${icon('arrow')}</button></footer>`;
}
