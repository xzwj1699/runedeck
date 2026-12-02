import type { Card, CardType } from '../engine/cards/types';
import { escape, type Lang } from './i18n';
import { glyph } from './runes';

const types: Record<CardType, {zh: string, en: string}> = {
  attack: { zh: '攻击', en: 'Attack' }, skill: { zh: '技巧', en: 'Skill' }, power: { zh: '能力', en: 'Power' },
  construct: { zh: '机关', en: 'Construct' }, curse: { zh: '诅咒', en: 'Curse' }, status: { zh: '状态', en: 'Status' },
};
export function handView(cards: readonly Card[], energy: number, lang: Lang): string {
  return cards.map((card, i) => `<button type="button" data-card="${i}" aria-pressed="false" class="card ${card.type} ${card.rarity}" ${energy < card.cost ? 'disabled' : ''}>
    <span class="card-top"><b class="cost">${card.cost}</b><span>${types[card.type][lang]}</span><kbd>${i+1}</kbd></span>
    ${glyph(card.id, card.type === 'attack')}<strong>${escape(card.name[lang])}</strong><small>${escape(card.description[lang])}</small>
  </button>`).join('');
}
