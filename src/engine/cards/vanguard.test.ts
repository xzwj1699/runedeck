import { describe, expect, it } from 'vitest';
import { starterDeck, vanguardCards } from './vanguard';

describe('Vanguard starter library', () => {
  it('provides twelve distinct tactical options with complete bilingual rules', () => {
    expect(new Set(vanguardCards.map(card => card.id)).size).toBeGreaterThanOrEqual(12);
    for (const card of vanguardCards) {
      expect(card.name.zh).toMatch(/[\u3400-\u9fff]/);
      expect(card.description.en.length).toBeGreaterThan(5);
      expect(card.cost).toBeGreaterThanOrEqual(0);
      expect(card.cost).toBeLessThanOrEqual(3);
      expect(card.effects.length).toBeGreaterThan(0);
    }
  });

  it('gives every card copy independent effects and sigils', () => {
    const deck = starterDeck();
    deck[0].effects[0].amount = 99;
    deck[0].sigils.push('PIERCE');
    expect(deck[1].effects[0].amount).toBe(7);
    expect(starterDeck()[0]).toEqual(vanguardCards[0]);
  });
});
