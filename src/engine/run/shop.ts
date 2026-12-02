import type { CustomRuleId } from './customRules';
import { allCards } from '../cards/catalog';
import { imprintDeck } from '../cards/fusion';
import { sigilIds } from '../cards/sigils';
import { copyCard, type Card, type HeroId, type SigilId } from '../cards/types';
import type { PRNG } from '../prng';
import { relicPool } from '../relics/catalog';
import type { RunState } from './runState';
import type { CharmId } from '../charms/catalog';
import { charmLoot, charmPrices, stowCharm } from './charmLoot';

export interface ShopOffer {
  id: string;
  kind: 'card' | 'relic' | 'imprint' | 'remove' | 'charm';
  price: number;
  sold: boolean;
  card?: Card;
  relic?: string;
  sigil?: SigilId;
  charm?: CharmId;
}

export interface Shop { offers: ShopOffer[] }

export function rewardPool(hero: HeroId, custom?:readonly CustomRuleId[]): Card[] {
  if(custom?.includes('mixed-deck')) return [...allCards];
  return allCards.filter(card => (card.hero === hero || card.hero === 'neutral') &&
    card.rarity !== 'starter' && card.type !== 'curse' && card.type !== 'status');
}

export function generateShop(rng: PRNG, hero: HeroId, owned: string[],custom?:readonly CustomRuleId[]): Shop {
  const cards = rng.shuffle(rewardPool(hero,custom)).slice(0, 3);
  const offers: ShopOffer[] = cards.map(card => ({
    id: 'card-' + card.id, kind: 'card', card: copyCard(card),
    price: card.rarity === 'rare' ? 52 : card.rarity === 'uncommon' ? 38 : 25, sold: false,
  }));
  const exclusive = relicPool('shop', owned);
  const relics = exclusive.length ? exclusive : relicPool(undefined, owned);
  if (relics.length) offers.push({ id: 'relic', kind: 'relic', relic: rng.pick(relics).id, price: 64, sold: false });
  offers.push({ id: 'imprint', kind: 'imprint', sigil: rng.pick(sigilIds), price: 32, sold: false },
    { id: 'remove', kind: 'remove', price: 28, sold: false });
  const stone=charmLoot(rng.getState(),'shop')!;
  offers.push({id:'charm',kind:'charm',charm:stone.id,price:charmPrices[stone.rarity],sold:false});
  return { offers };
}

export function purchase(run: RunState, offerId: string, deckIndex = -1): boolean {
  const offer = run.shop?.offers.find(entry => entry.id === offerId);
  if (run.phase !== 'shop' || !offer || offer.sold || run.gold < offer.price) return false;
  if (offer.kind === 'card' && offer.card) run.deck.push(copyCard(offer.card));
  else if (offer.kind === 'relic' && offer.relic && !run.relics.includes(offer.relic)) run.relics.push(offer.relic);
  else if (offer.kind === 'charm' && offer.charm) {
    if(!stowCharm(run,offer.charm)) return false;
  } else if (offer.kind === 'imprint' && offer.sigil) {
    if (!imprintDeck(run.deck, deckIndex, offer.sigil)) return false;
  } else if (offer.kind === 'remove' && Number.isInteger(deckIndex) && run.deck[deckIndex] && run.deck.length > 1) {
    run.deck.splice(deckIndex, 1);
  } else return false;
  run.gold -= offer.price;
  offer.sold = true;
  return true;
}
