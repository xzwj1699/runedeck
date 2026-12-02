import { expect, it } from 'vitest';
import { cardCatalog } from '../cards/catalog';
import { copyCard } from '../cards/types';
import { starterDeck } from '../cards/vanguard';
import { canChooseEvent, chooseEvent, events, type EventWallet } from './events';

function wallet(): EventWallet {
  return { hp: 40, maxHp: 60, gold: 80, deck: [...starterDeck(), copyCard(cardCatalog.get('debt')!)], relics: [], rng: 14 };
}

it('offers at least 25 distinct stories and resolves every authored branch deterministically', () => {
  expect(new Set(events.map(e => e.id)).size).toBeGreaterThanOrEqual(25);
  for (const event of events) {
    expect(event.story.en.length).toBeGreaterThan(12);
    expect(event.choices.length).toBeGreaterThanOrEqual(2);
    for (const [i, choice] of event.choices.entries()) {
      const a = wallet(), b = wallet();
      expect(canChooseEvent(a, event.id, i)).toBe(true);
      expect(chooseEvent(a, event.id, i)).toBe(true);
      chooseEvent(b, event.id, i);
      expect(a).toEqual(b);
      expect(a.gold).toBe(80 + (choice.outcome.gold ?? 0));
      if (choice.outcome.relic) expect(a.relics.length).toBe(1);
      if (choice.outcome.fuse) expect(a.deck.some(card => card.fusedFrom)).toBe(true);
      if (choice.outcome.imprint) expect(a.deck.some(card => card.sigils.includes(choice.outcome.imprint!))).toBe(true);
      if (choice.outcome.removeCurse) expect(a.deck.some(card => card.type === 'curse')).toBe(false);
      if (!Object.keys(choice.outcome).length) expect(a).toEqual(wallet());
    }
  }
});

it('rejects unaffordable costs, fatal sacrifices and unavailable materials without spending resources', () => {
  const run = wallet();
  run.gold = 0; run.hp = 2; run.deck = [];
  const before = JSON.stringify(run);
  for (const id of ['auction','bell','moth','loom','mirrors','invalid']) {
    expect(chooseEvent(run, id, 0)).toBe(false);
  }
  expect(JSON.stringify(run)).toBe(before);
  expect(chooseEvent(run, 'auction', 1)).toBe(true);
});
