import { describe, expect, it } from 'vitest';
import { previewCardPlay } from '../combat/preview';
import { summonConstruct } from '../combat/constructs';
import { freeStep } from '../combat/freeStep';
import { playCard, validTargets } from '../combat/resolver';
import { createCombat } from '../combat/state';
import { allCards, cardCatalog } from './catalog';
import { artificerCards } from './artificer';
import { chronobladeCards } from './chronoblade';
import { elementalistCards } from './elementalist';
import { neutralCards } from './neutral';
import { vanguardCards } from './vanguard';

describe('registered card library', () => {
  it('has 36 cards for each hero plus 12 neutrals including curses and statuses', () => {
    for (const deck of [vanguardCards, elementalistCards, artificerCards, chronobladeCards]) expect(deck).toHaveLength(36);
    expect(neutralCards.length).toBe(12);
    expect(cardCatalog.size).toBe(allCards.length);
    expect(neutralCards.map(c => c.type)).toEqual(expect.arrayContaining(['status', 'curse']));
  });
  it.each(allCards)('can preview and resolve $id through the legal combat API', card => {
    const state = createCombat(43, { deck: [card] });
    state.units.find(unit => unit.kind === 'enemy')!.pos = { x: 0, y: 1 };
    summonConstruct(state, { x: 2, y: 0 }, 'turret', 0, true);
    if(card.targeting==='AFTERIMAGE_TILE') {
      state.relics.push('refracting-hourglass');
      expect(freeStep(state,{x:1,y:0})).toBe(true);
      state.hand.unshift(cardCatalog.get('needle-blink')!);
      expect(playCard(state,0,{x:2,y:2})).toBe(true);
      expect(state.afterimages).toEqual([{x:1,y:1},{x:1,y:0}]);
    }
    const target = validTargets(state, 0)[0];
    expect(card.name.zh).toMatch(/[\u3400-\u9fff]/);
    expect(card.name.en).toMatch(/[a-z]/i);
    expect(card.description.zh).toMatch(/[\u3400-\u9fff]/);
    expect(card.description.en.length).toBeGreaterThan(5);
    expect(card.sigils.length).toBeLessThanOrEqual(2);
    expect(target).toBeDefined();
    const preview = previewCardPlay(state, 0, target)!;
    const events = state.log.length;
    expect(playCard(state, 0, target)).toBe(true);
    expect(state.log.slice(events)).toEqual(preview.events);
  });
});
