import { expect, it } from 'vitest';
import { fuseCards } from './fusion';
import { previewCardPlay } from '../combat/preview';
import { createCombat, getHero } from '../combat/state';
import { playCard } from '../combat/resolver';
import { tileAt } from '../elements';
import { elementalistCards, elementalistStarterDeck } from './elementalist';

const spell = (id: string) => elementalistCards.find(card => card.id === id)!;
it('starts with ten independent cards that can react without a reward', () => {
  const deck = elementalistStarterDeck();
  expect(deck).toHaveLength(10);
  const state = createCombat(1, { deck });
  state.hand = [spell('rime-stitch'), spell('ember-stitch')];
  const enemy = state.units[1];
  expect(playCard(state, 0, enemy.pos)).toBe(true);
  expect(playCard(state, 0, enemy.pos)).toBe(true);
  expect(state.log.some(entry => entry.kind === 'reaction' && entry.detail === 'MELT')).toBe(true);
});

it('paints exactly one five-cell row, including empty cells', () => {
  const state = createCombat(1, { deck: [spell('sleet-line')] });
  expect(playCard(state, 0, { x: 2, y: 0 })).toBe(true);
  expect(state.tiles.slice(0, 5)).toEqual(Array(5).fill('FROST'));
  expect(state.tiles.slice(5)).toEqual(Array(10).fill('NORMAL'));
});

it('clips a cross to the board and guards its caster with fresh amplification', () => {
  const state = createCombat(2, { deck: [spell('cloud-loom')] });
  expect(playCard(state, 0, { x: 0, y: 0 })).toBe(true);
  expect(state.tiles.filter(tile => tile === 'RUNE_AMP')).toHaveLength(3);
  state.hand = [spell('loomstone')];
  expect(playCard(state, 0, getHero(state).pos)).toBe(true);
  expect(tileAt(state, getHero(state).pos)).toBe('RUNE_AMP');
  expect(getHero(state).block).toBe(6);
});

it('shows and spends all energy for an X card, including a fused catalyst and zero energy', () => {
  for (const energy of [0, 1, 3, 5]) {
    const card = spell('glass-tide');
    const state = createCombat(6, { deck: [card] });
    state.energy = energy;
    const pos = state.units[1].pos;
    const prediction = previewCardPlay(state, 0, pos)!;
    expect(prediction.energyDelta).toBe(-energy || 0);
    expect(playCard(state, 0, pos)).toBe(true);
    expect(state.energy).toBe(0);
    expect(state.units[1].hp).toBe(Math.max(0, state.units[1].maxHp - 5 * energy));
  }
  const hybrid = fuseCards(spell('silk-ward'), spell('glass-tide'));
  expect(hybrid.xCost).toBe(true);
  expect(hybrid.resonance).toBe('aegis-edge');
  const state = createCombat(9, { deck: [hybrid] });
  state.units[1].hp = state.units[1].maxHp = 28;
  expect(playCard(state, 0, getHero(state).pos)).toBe(true);
  expect(state.energy).toBe(0);
  expect(getHero(state).block).toBe(7);
  expect(state.units[1].hp).toBe(11); // 3 Energy × 5, plus 30% of the 7 newly gained Block.
});
