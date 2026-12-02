import { describe, expect, it } from 'vitest';
import { previewCardPlay } from '../combat/preview';
import { playCard, validTargets } from '../combat/resolver';
import { createCombat, getHero } from '../combat/state';
import { adaptCatalyst, canFuse, canImprint, fuseCards, fuseDeck, imprintCard, imprintDeck } from './fusion';
import { copyCard, type Card } from './types';
import { vanguardCards } from './vanguard';

const template = (id: string) => copyCard(vanguardCards.find(card => card.id === id)!);

describe('fusion workbench', () => {
  it('builds, forecasts and plays 144 ordered combinations on real combat boards', () => {
    const source = vanguardCards.slice(0, 12);
    const snapshot = JSON.stringify(source);
    for (const [i, base] of source.entries()) {
      for (const [j, catalyst] of source.entries()) {
        const fused = fuseCards(base, catalyst);
        expect(fused).toEqual(fuseCards(base, catalyst));
        expect(fused.targeting).toBe(base.targeting);
        const sequence = i === j ? base.effects : [...base.effects, ...catalyst.effects];
        expect(fused.effects.map(s => s.kind)).toEqual(sequence.map(s => s.kind));
        expect(fused.sigils.length).toBeGreaterThan(0);
        expect(fused.name.zh).toContain(base.name.zh);
        expect(fused.name.en).toContain(base.name.en);
        const state = createCombat(1 + i * 12 + j, { deck: [fused] });
        state.units[1].pos = { x: 2, y: 1 };
        const [pos] = validTargets(state, 0);
        const projection = previewCardPlay(state, 0, pos)!;
        const previous = state.log.length;
        expect(playCard(state, 0, pos)).toBe(true);
        expect(state.log.slice(previous)).toEqual(projection.events);
        expect(state.energy).toBe(3 + projection.energyDelta);
        expect(state.units.every(unit => Number.isFinite(unit.hp) && unit.hp >= 0)).toBe(true);
      }
    }
    expect(JSON.stringify(source)).toBe(snapshot);
  });

  it('caps costs at three, discounts a matched pair and keeps a zero-cost pair free', () => {
    const strike = template('strike'), dash = template('dash');
    expect(fuseCards(strike, strike).cost).toBe(1);
    const rare = { ...template('pommel'), rarity: 'rare' as const, cost: 1 };
    expect(fuseCards(strike, rare).cost).toBe(2);
    expect(fuseCards({ ...strike, cost: 3 }, rare).cost).toBe(3);
    expect(fuseCards(dash, dash).cost).toBe(0);
    expect(fuseCards(dash, strike).cost).toBe(1);
  });

  it('inherits unique sigils from the base first, runs effects in order, and protects original cards', () => {
    const guard = template('guard'), slam = template('slam');
    guard.sigils = ['RETAIN'];
    slam.sigils = ['RETAIN', 'PIERCE'];
    const fused = fuseCards(guard, slam);
    expect(fused.sigils).toEqual(['RETAIN', 'PIERCE']);
    const state = createCombat(7, { deck: [fused] });
    const hero = getHero(state);
    const enemy = state.units[1];
    enemy.pos = { x: 2, y: 1 };
    expect(playCard(state, 0, hero.pos)).toBe(true);
    expect(hero.hp).toBe(hero.maxHp);
    expect(hero.block).toBe(7);
    expect(fused.resonance).toBe('aegis-edge');
    expect(enemy.hp).toBe(enemy.maxHp - 12); // 3 + 7 Block, plus 30% of that Block from Aegis Reprisal.
    fused.effects[0].amount = 100;
    expect(guard.effects[0].amount).toBe(7);
  });

  it('resolves an enemy base followed by a movement catalyst to a nearby empty tile', () => {
    const fused = fuseCards(template('strike'), template('dash'));
    const state = createCombat(4, { deck: [fused] });
    const hero = getHero(state), enemy = state.units[1];
    enemy.pos = { x: 2, y: 1 };
    const destination = adaptCatalyst(state, hero, enemy.pos, 'EMPTY_TILE', template('dash'));
    expect(playCard(state, 0, enemy.pos)).toBe(true);
    expect(hero.pos).toEqual(destination);
    expect(hero.pos).not.toEqual(enemy.pos);
    expect(hero.block).toBe(2);
  });

  it('keeps a shared enemy target locked through both halves after a lethal first strike', () => {
    const fused = fuseCards(template('strike'), template('pommel'));
    const state = createCombat(4, { deck: [fused] });
    const enemy = state.units[1];
    enemy.pos = { x: 2, y: 1 };
    enemy.hp = 1;
    expect(playCard(state, 0, enemy.pos)).toBe(true);
    expect(enemy.hp).toBe(0);
    expect(state.units.slice(2).every(unit => unit.hp === unit.maxHp)).toBe(true);
  });

  it('rejects status, curse, and previously fused material in either position', () => {
    const material = template('study');
    const rejected: Card[] = [
      { ...material, type: 'status' }, { ...material, type: 'curse' }, fuseCards(material, material),
    ];
    for (const other of rejected) {
      expect(canFuse(material, other)).toBe(false);
      expect(canFuse(other, material)).toBe(false);
      expect(() => fuseCards(material, other)).toThrow(RangeError);
    }
  });

  it('commits the deck replacement atomically for both index orders', () => {
    for (const [a,b] of [[0,2], [2,0]]) {
      const deck = [template('strike'), template('study'), template('guard')];
      const original = JSON.stringify(deck);
      expect(fuseDeck(deck, a, a)).toBeUndefined();
      expect(fuseDeck(deck, -1, b)).toBeUndefined();
      expect(fuseDeck(deck, a, 1.5)).toBeUndefined();
      expect(JSON.stringify(deck)).toBe(original);
      const result = fuseDeck(deck, a, b);
      expect(deck).toHaveLength(2);
      expect(deck).toContain(result);
      expect(deck.some(c => c.id === 'study')).toBe(true);
    }
  });

  it('imprints independent permanent copies, rejects duplicates and enforces two slots', () => {
    const initial = template('strike');
    const deck = [initial];
    const engraved = imprintDeck(deck, 0, 'CHILL');
    expect(initial.sigils).toEqual([]);
    expect(engraved?.sigils).toEqual(['CHILL']);
    expect(imprintDeck(deck, 0, 'CHILL')).toBeUndefined();
    expect(imprintDeck(deck, 0, 'SWIFT')?.sigils).toEqual(['CHILL', 'SWIFT']);
    expect(canImprint(deck[0], 'ECHO')).toBe(false);
    expect(() => imprintCard(deck[0], 'ECHO')).toThrow(RangeError);
    expect(canImprint({ ...initial, type: 'curse' }, 'SWIFT')).toBe(false);
    expect(canImprint({ ...initial, type: 'status' }, 'SWIFT')).toBe(false);
    expect(fuseCards(deck[0], template('guard')).id).not.toEqual(fuseCards(initial, template('guard')).id);
  });
});
