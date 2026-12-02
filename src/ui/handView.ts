import type { Card, CardType } from '../engine/cards/types';
import { sigils } from '../engine/cards/sigils';
import { escape, tr, type Lang } from './i18n';
import { sigilHint } from './cardRules';
import { cardBody,resonanceTerm } from './resonanceView';
import { rangeBadge } from './spatialView';
import { cardArt } from './cardArt';
import './cardArt.css';

const types: Record<CardType, {zh: string, en: string}> = {
  attack: { zh: '攻击', en: 'Attack' }, skill: { zh: '技巧', en: 'Skill' }, power: { zh: '能力', en: 'Power' },
  construct: { zh: '机关', en: 'Construct' }, curse: { zh: '诅咒', en: 'Curse' }, status: { zh: '状态', en: 'Status' },
};
export function sigilList(card: Card, lang: Lang, describe = false): string {
  if (!card.sigils.length) return '';
  return `<span class="sigil-list">${card.sigils.map(id => {
    const def = sigils[id];
    return `<span title="${escape(def.description[lang])}">✧ ${describe?escape(def.name[lang])+' · '+escape(def.description[lang]):escape(sigilHint(id,lang))}</span>`;
  }).join('')}</span>`;
}
export function printedCost(card: Card): string {
  return card.xCost ? (card.cost ? 'X≥' + card.cost : 'X') : String(card.cost);
}
export function cardName(card: Card, lang: Lang): string {
  return escape(card.name[lang]) + (card.rarity === 'fused' ? ` <em>${card.mythic?tr(lang)('传奇','Mythic'):tr(lang)('融合','Fused')}</em>` : '') +
    (card.temporary ? ` <span class="temporary-label">${tr(lang)('临时 · 打出后消失','Temporary · exhausts on play')}</span>` : '');
}
export const handHotkeys=['1','2','3','4','5','6','7','8','9','0','-'];
export function handView(cards: readonly Card[], energy: number, lang: Lang, costFor: (card: Card) => number = card => card.cost, relics:readonly string[]=[]): string {
  return cards.map((card, i) => `<button type="button" data-card="${i}" data-school="${card.hero}" aria-pressed="false" class="card ${card.type} ${card.rarity}${card.mythic?' mythic':''}" ${energy < costFor(card) ? 'data-unaffordable aria-description="'+tr(lang)('能量不足，可查看关键词。','Insufficient Energy. Select to inspect keywords.')+'"' : ''}>
    <span class="card-top"><b class="cost">${card.xCost ? 'X·' + costFor(card) : costFor(card)}</b><span>${types[card.type][lang]}</span><kbd>${handHotkeys[i]}</kbd></span>
    ${cardArt(card)}<strong>${cardName(card,lang)}</strong>${rangeBadge(card,lang,relics)}${resonanceTerm(card,lang,true)}<small>${cardBody(card,lang)}</small>${sigilList(card,lang)}
  </button>`).join('');
}
