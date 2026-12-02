import { expect, it } from 'vitest';
import { vanguardCards } from '../cards/vanguard';
import { chooseCombatAction } from '../ai/tactics';
import { freeStep } from '../combat/freeStep';
import { endTurn, playCard } from '../combat/resolver';
import { createCombat, getHero } from '../combat/state';

it('resolves a full starter encounter and locks the completed board', () => {
  const strike = vanguardCards.find(card => card.id === 'strike')!;
  const state = createCombat(42, { deck: Array(10).fill(strike) });
  for (let round = 0; round < 10 && state.outcome === 'active'; round++) {
    while (state.energy && state.hand.length && state.outcome === 'active') {
      const action = chooseCombatAction(state);
      if (action.kind === 'end') break;
      expect(action.kind === 'step' ? freeStep(state, action.pos) : playCard(state, action.index, action.pos)).toBe(true);
    }
    endTurn(state);
  }
  expect(state.outcome).toBe('victory');
  const finished = JSON.stringify(state);
  endTurn(state);
  expect(playCard(state, 0, getHero(state).pos)).toBe(false);
  expect(JSON.stringify(state)).toBe(finished);
});

it('lets the telegraphed starter attacks finish an undefended battle', () => {
  const state = createCombat(7);
  for (let round = 0; round < 50 && state.outcome === 'active'; round++) endTurn(state);
  expect(state.outcome).toBe('defeat');
  expect(getHero(state).hp).toBe(0);
});
