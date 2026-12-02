import { neutralCards } from './neutral';
import { vanguardCards } from './vanguard';

export const allCards = [...vanguardCards, ...neutralCards];
export const cardCatalog = new Map(allCards.map(card => [card.id, card]));
