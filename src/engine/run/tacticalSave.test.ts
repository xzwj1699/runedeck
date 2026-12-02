import { describe, expect, it } from 'vitest';
import { fuseCards } from '../cards/fusion';
import type { Card } from '../cards/types';
import { createRun, availableNodes, enterRoom } from './runState';
import { deserializeRun, importRun, serializeRun, shareRun } from './serialization';

const legacyKeys = new Set(['linePierce', 'lob', 'freeSteps', 'maxFreeSteps']);
const legacyFields = (key: string, value: unknown) =>
  legacyKeys.has(key) || (key === 'range' && typeof value === 'string') ? undefined : value;

describe('RD1 tactical rules migration', () => {
  it('restores old permanent cards, old hybrids and every combat pile without drawing new cards', () => {
    const run = createRun(9);
    run.deck[0] = fuseCards(run.deck[0], run.deck[4]);
    expect(enterRoom(run, availableNodes(run)[0].id)).toBe(true);
    const battle = run.combat!;
    battle.discardPile.push(battle.hand.pop()!);
    const old = JSON.stringify(run, legacyFields);
    const loaded = deserializeRun(old)!;
    expect(loaded.deck.map(card => card.id)).toEqual(run.deck.map(card => card.id));
    expect(loaded.deck[0].fusedFrom).toEqual(run.deck[0].fusedFrom);
    const restored = loaded.combat!;
    expect([restored.freeSteps, restored.maxFreeSteps, restored.rng, restored.log]).toEqual([1, 1, battle.rng, battle.log]);
    const shape = (card: Card) => [card.id, card.range];
    for (const pile of ['hand', 'drawPile', 'discardPile'] as const) {
      expect(restored[pile].map(shape)).toEqual(battle[pile].map(shape));
    }
    restored.freeSteps = 0;
    expect(importRun(shareRun(loaded))).toEqual(loaded);
  });

  it('rejects malformed spatial metadata instead of treating it as an old save', () => {
    const run = createRun(9);
    enterRoom(run, availableNodes(run)[0].id);
    for (const [key, invalid] of [['range', 'ANYWHERE'], ['freeSteps', -1], ['maxFreeSteps', 0.5]] as const) {
      const corrupt = JSON.stringify(run, (name, value: unknown) => name === key ? invalid : value);
      expect(deserializeRun(corrupt)).toBeUndefined();
    }
    expect(deserializeRun(serializeRun(run))).toEqual(run);
  });

  it('restores range on old card rewards and stock before the player takes or purchases them', () => {
    const shopRun = createRun(42);
    const shop = availableNodes(shopRun)[0];
    shop.type = 'shop';
    enterRoom(shopRun, shop.id);
    const rewardRun = createRun(13);
    enterRoom(rewardRun, availableNodes(rewardRun)[0].id);
    rewardRun.phase = 'reward';
    delete rewardRun.combat;
    rewardRun.reward = { gold: 10, cards: [rewardRun.deck[0]] };
    for (const current of [shopRun, rewardRun]) {
      const old = JSON.stringify(current, legacyFields);
      const restored = deserializeRun(old)!;
      const cards = restored.reward?.cards ?? restored.shop!.offers.flatMap(offer => offer.card ?? []);
      expect(cards.length).toBeGreaterThan(0);
      expect(cards.every(card => !!card.range)).toBe(true);
      expect(importRun(shareRun(restored))).toEqual(restored);
    }
  });
});
