import { expect, it } from 'vitest';
import { cardCatalog } from '../cards/catalog';
import { fuseCards } from '../cards/fusion';
import { endTurn, playCard } from '../combat/resolver';
import { cloneCombat, createCombat, getHero } from '../combat/state';

it('a zero-cost draw and energy fusion cannot recycle indefinitely with a second draw card', () => {
  const scribe = cardCatalog.get('scribe')!;
  const battery = fuseCards(scribe, cardCatalog.get('measured-breath')!);
  const state = createCombat(25, { deck: [battery, scribe] });
  const initial = cloneCombat(state);
  function emptyHand(): number {
    let plays = 0;
    while (plays < 1000 && playCard(state, 0, getHero(state).pos)) plays++;
    return plays;
  }
  expect(emptyHand()).toBe(4);
  expect(battery.resonance).toBe('flow');
  expect(state.energy).toBe(6);
  expect(state.discardPile).toHaveLength(2);
  const restored = JSON.parse(JSON.stringify(state)) as typeof state;
  endTurn(state);
  endTurn(restored);
  expect(restored).toEqual(state);
  expect(state.hand).toHaveLength(2);
  expect(emptyHand()).toBeLessThanOrEqual(4);
  expect(initial.hand[0]).not.toHaveProperty('recycledTurn');
  expect(battery).not.toHaveProperty('recycledTurn');
});
