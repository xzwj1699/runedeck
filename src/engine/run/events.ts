import { cardCatalog } from '../cards/catalog';
import { canFuse, canImprint, fuseDeck, imprintDeck } from '../cards/fusion';
import { copyCard, type Card } from '../cards/types';
import { PRNG } from '../prng';
import { relicPool } from '../relics/catalog';
import { events } from './eventStories';
import type { CharmId } from '../charms/catalog';
import { hasBeltSpace, stowCharm } from './charmLoot';
export { events, type EventDef } from './eventStories';

export interface EventWallet {
  hp: number;
  maxHp: number;
  gold: number;
  deck: Card[];
  relics: string[];
  belt?: CharmId[];
  rng: number;
}
export const eventCatalog = new Map(events.map(event => [event.id, event]));
const availableRelics = (run: EventWallet) => relicPool(undefined, run.relics).filter(relic => relic.rarity !== 'boss' && relic.rarity !== 'shop');
const materials = (deck: readonly Card[]) => deck.flatMap((card, index) => canFuse(card, card) ? [index] : []);

export function eventChoiceBlock(run: EventWallet, eventId: string, index: number): 'unavailable' | 'full-belt' | undefined {
  const result = eventCatalog.get(eventId)?.choices[index]?.outcome;
  if (!result || run.gold + (result.gold ?? 0) < 0 || run.hp + (result.hp ?? 0) < 1) return 'unavailable';
  if (run.maxHp + (result.maxHp ?? 0) < 1) return 'unavailable';
  if (result.card && !cardCatalog.has(result.card)) return 'unavailable';
  if (result.charm && !hasBeltSpace(run)) return 'full-belt';
  if (result.relic && !availableRelics(run).length) return 'unavailable';
  if (result.fuse && materials(run.deck).length < 2) return 'unavailable';
  if (result.removeCurse && !run.deck.some(card => card.type === 'curse')) return 'unavailable';
  if (result.imprint && !run.deck.some(card => canImprint(card, result.imprint!))) return 'unavailable';
}

export function canChooseEvent(run: EventWallet, eventId: string, index: number): boolean {
  return eventChoiceBlock(run,eventId,index)===undefined;
}

export function chooseEvent(run: EventWallet, eventId: string, index: number): boolean {
  if (!canChooseEvent(run, eventId, index)) return false;
  const result = eventCatalog.get(eventId)!.choices[index].outcome;
  const rng = new PRNG(run.rng);
  if (result.charm) stowCharm(run,result.charm);
  if (result.removeCurse) run.deck.splice(run.deck.findIndex(card => card.type === 'curse'), 1);
  if (result.fuse) {
    const [a, b] = rng.shuffle(materials(run.deck));
    fuseDeck(run.deck, a, b);
  }
  if (result.imprint) {
    const eligible = run.deck.flatMap((card, i) => canImprint(card, result.imprint!) ? [i] : []);
    imprintDeck(run.deck, rng.pick(eligible), result.imprint);
  }
  if (result.card) run.deck.push(copyCard(cardCatalog.get(result.card)!));
  if (result.relic) run.relics.push(rng.pick(availableRelics(run)).id);
  run.gold += result.gold ?? 0;
  run.maxHp += result.maxHp ?? 0;
  run.hp = Math.min(run.maxHp, run.hp + (result.hp ?? 0));
  run.rng = rng.getState();
  return true;
}
