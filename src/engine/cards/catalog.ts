import { artificerCards } from './artificer';
import { chronobladeCards } from './chronoblade';
import { elementalistCards } from './elementalist';
import { neutralCards } from './neutral';
import { vanguardCards } from './vanguard';

export const allCards = [...vanguardCards, ...elementalistCards, ...artificerCards, ...chronobladeCards, ...neutralCards];
export const cardCatalog = new Map(allCards.map(card => [card.id, card]));
