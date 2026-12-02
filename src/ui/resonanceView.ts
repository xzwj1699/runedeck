import { resonanceCatalog, resonances } from '../engine/cards/resonances';
import { activeResonance,cardRulesText,sigilHint } from './cardRules';
import type { Card } from '../engine/cards/types';
import type { Profile } from '../engine/meta/profile';
import { cardArt } from './cardArt';
import { escape, tr, type Lang } from './i18n';
import { rangeBadge } from './spatialView';

export function resonanceTerm(card:Card, lang:Lang, showEffect=false):string {
  const entry=card.resonance && resonanceCatalog[card.resonance];
  if(!entry) return '';
  const t=tr(lang),name=escape(entry.name[lang]);
  const effect=escape(activeResonance(card)![lang]);
  return `<span class="resonance-term" data-resonance="${entry.id}" title="${effect}">✦ ${t('共鸣','Resonance')} · ${name}</span>${showEffect?`<span class="resonance-effect">${effect}</span>`:''}`;
}

export function cardBody(card:Card,lang:Lang):string {
  return '<span data-card-body'+(card.fusedFrom?' class="forge-values"':'')+'>'+escape(cardRulesText(card,lang))+'</span>';
}
export function fusedValues(card:Card,lang:Lang):string {
  return card.fusedFrom ? cardBody(card,lang) : '';
}

export function resonanceHall(profile:Profile,lang:Lang):string {
  const t=tr(lang),discovered=new Set(profile.discovered);
  const count=resonances.filter(r=>discovered.has('resonance:'+r.id)).length;
  const cards=profile.mythicHall;
  return `<section class="resonance-library"><h3>${t('融合共鸣谱','Resonance recipes')} <small>${count} / ${resonances.length} ${t('已发现','discovered')}</small></h3>
    <div class="codex-entries">${resonances.map(entry=>{
      const seen=discovered.has('resonance:'+entry.id);
      return `<details data-recipe="${entry.id}"><summary><span class="discovery-dot ${seen?'seen':''}" aria-hidden="true"></span><strong>${escape(entry.name[lang])}</strong><small>${seen?t('已发现','Discovered'):t('未发现','Undiscovered')}</small></summary><dl class="recipe-facts"><dt>${t('配方','Recipe')}</dt><dd>${escape(entry.recipe[lang])}</dd><dt>${t('共鸣','Resonance')}</dt><dd>${escape(entry.description[lang])}</dd><dt>${t('传奇','Mythic')}</dt><dd>${escape(entry.mythic[lang])}</dd></dl></details>`;
    }).join('')}</div>
    <h3>${t('神牌名人堂','Mythic hall')} <small>${cards.length} ${t('张收藏','collected')}</small></h3>
    ${cards.length?`<div class="hall-cards">${cards.map(card=>`<article class="mythic-panel" data-hall-card="${escape(card.id)}">${cardArt(card)}<h4>${escape(card.name[lang])}</h4><small>${card.xCost?'X · ':''}${card.cost} ${t('能量','Energy')} · ${rangeBadge(card,lang)}</small>${resonanceTerm(card,lang,true)}${cardBody(card,lang)}<small>${t('印记','Sigils')} ${card.sigils.length}/3 · ${card.sigils.map(id=>escape(sigilHint(id,lang))).join(' / ')}</small></article>`).join('')}</div>`:`<p class="ledger-empty">${t('在第二幕或第三幕的远古熔炉升华一张融合牌，即可将它收入收藏。','Elevate a fused card at an Ancient Forge in Act II or III to add it to your collection.')}</p>`}</section>`;
}
