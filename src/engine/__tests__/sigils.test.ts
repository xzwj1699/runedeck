import { describe, expect, it } from 'vitest';
import { sigilIds, sigils } from '../cards/sigils';
import type { Card, EffectStep, SigilId } from '../cards/types';
import { endTurn, executeIntent, playCard } from '../combat/resolver';
import { createCombat, getHero, type CombatState } from '../combat/state';
import { setTerrain, tileAt } from '../elements';
import type { Unit } from '../types';

function card(id: string, marks: SigilId[], ...effects: EffectStep[]): Card {
  return { id, name: { zh: id, en: id }, description: { zh: id, en: id }, cost: 1,
    hero: 'vanguard', rarity: 'common', type: 'attack', range: 'REACH_2', targeting: 'ANY_ENEMY',
    effects, sigils: marks, upgraded: false };
}
function pawn(id = 'foe', x = 3, y = 1): Unit {
  return { id, templateId: id, name: { zh: id, en: id }, kind: 'enemy', pos: { x, y }, hp: 100, maxHp: 100, block: 0 };
}
function setup(...foes: Unit[]): CombatState { return createCombat(22, { deck: [], enemies: foes.length ? foes : [pawn()] }); }
function cast(s: CombatState, c: Card, target = s.units[1]): void {
  s.hand.unshift(c);
  expect(playCard(s, 0, target.pos)).toBe(true);
}
const strike: EffectStep = { kind: 'DAMAGE', amount: 10 };
const shove: EffectStep = { kind: 'PUSH', amount: 1 };

describe('sigil modifiers in legal plays', () => {
  it('describes all twelve in both languages', () => {
    expect(sigilIds).toHaveLength(12);
    for (const { name, description } of Object.values(sigils)) {
      for (const text of [name, description]) expect(text.zh.length * text.en.length).toBeGreaterThan(0);
    }
  });
  it('echoes only once per turn for 60% attack and Block, without recursive copies', () => {
    const s = setup(), echo = card('echo', ['ECHO'], strike, { kind: 'BLOCK', amount: 5 });
    cast(s, echo);
    cast(s, echo);
    expect([s.units[1].hp, getHero(s).block, s.energy]).toEqual([74, 13, 1]);
    endTurn(s);
    const before = s.units[1].hp;
    cast(s, echo);
    expect(before - s.units[1].hp).toBe(16);
    expect(s.log.filter(e => e.kind === 'play')).toHaveLength(3);
  });
  it('draws one card with Swift', () => {
    const s = setup();
    s.drawPile.push(card('drawn', []));
    cast(s, card('swift', ['SWIFT']));
    expect(s.hand.map(c => c.id)).toEqual(['drawn']);
  });
  it('refunds once on either collision or reaction, and never on an ordinary strike', () => {
    const s = setup(pawn('foe', 4));
    getHero(s).pos = { x: 2, y: 1 };
    cast(s, card('refund', ['REFUND'], strike));
    expect(s.energy).toBe(2);
    cast(s, card('refund', ['REFUND'], shove, shove));
    expect(s.energy).toBe(2);
    setTerrain(s, s.units[1].pos, 'FROST');
    cast(s, card('refund', ['REFUND'], { kind: 'SET_TILE', tile: 'FIRE', amount: 0 }));
    expect(s.energy).toBe(2);
  });
  it('retains only marked cards through discard and subsequent draw', () => {
    const s = setup();
    s.hand = [card('memory', ['RETAIN']), card('spent', [])];
    s.drawPile = Array.from({ length: 6 }, () => card('fresh', []));
    endTurn(s);
    expect(s.hand.map(c => c.id)).toEqual(['memory', ...Array<string>(5).fill('fresh')]);
    expect(s.discardPile.map(c => c.id)).toEqual(['spent']);
  });
  it('pierces Block while preserving incoming Vulnerable', () => {
    const s = setup(), foe = s.units[1];
    foe.block = 99; foe.status = { vulnerable: 1 };
    cast(s, card('pierce', ['PIERCE'], strike));
    expect([foe.hp, foe.block]).toEqual([85, 99]);
  });
  it('splashes only orthogonally adjacent living enemies', () => {
    const s = setup(pawn('target', 3), pawn('near', 4), pawn('diagonal', 4, 0));
    cast(s, card('splash', ['SPLASH'], strike));
    expect(s.units.slice(1).map(u => u.hp)).toEqual([90, 95, 100]);
  });
  it('ignites the tile and applies exactly two burn stacks', () => {
    const s = setup(), foe = s.units[1];
    cast(s, card('ignite', ['IGNITE']));
    expect([tileAt(s, foe.pos), foe.status?.burn]).toEqual(['FIRE', 2]);
  });
  it('freezes the tile and applies one chill', () => {
    const s = setup(), foe = s.units[1];
    cast(s, card('chill', ['CHILL']));
    expect([tileAt(s, foe.pos), foe.status?.chill]).toEqual(['FROST', 1]);
  });
  it('conducts three damage through the target and its neighbor with Volt', () => {
    const s = setup(pawn('target', 3), pawn('adjacent', 4)), foe = s.units[1];
    setTerrain(s, s.units[2].pos, 'SHOCK');
    cast(s, card('volt', ['VOLT']));
    expect([tileAt(s, foe.pos), foe.hp, s.units[2].hp]).toEqual(['SHOCK', 97, 97]);
  });
  it('adds one tile to existing push or supplies a single push when absent', () => {
    const s = setup(pawn('foe', 2)), foe = s.units[1];
    cast(s, card('forced-shove', ['FORCE'], shove));
    expect([foe.pos.x, foe.hp]).toEqual([4, 100]);
    cast(s, { ...card('forced-strike', ['FORCE'], strike), range: 'HERO_ROW' });
    expect(foe.hp).toBe(86);
  });
  it('heals once when Leech kills through collateral damage, capped at max HP', () => {
    const s = setup(pawn('target', 3), pawn('adjacent', 4)), hero = getHero(s);
    hero.hp -= 2;
    s.units[2].hp = 3;
    cast(s, card('leech', ['SPLASH', 'LEECH'], strike));
    expect([hero.hp, s.units[1].hp, s.units[2].hp]).toEqual([hero.maxHp, 90, 0]);
  });
  it('guarantees even six Innate cards before the first normal draw across twenty seeds', () => {
    const deck = Array.from({ length: 18 }, (_, i) => card(String(i), i < 6 ? ['INNATE'] : []));
    for (let seed = 1; seed <= 20; seed++) {
      const s = createCombat(seed, { deck });
      expect(s.hand).toHaveLength(6);
      expect(s.hand.every(c => c.sigils.includes('INNATE'))).toBe(true);
    }
  });
});

describe('stances and afflictions', () => {
  it('returns counter damage on a direct attack which wounds the hero, until next turn', () => {
    const s = setup(), hero = getHero(s), foe = s.units[1];
    cast(s, card('counter', [], { kind: 'COUNTER', amount: 6 }));
    foe.intent = { kind: 'line', range: 5, amount: 4, direction: 'left', name: foe.name };
    hero.block = 4;
    executeIntent(s, foe);
    expect(foe.hp).toBe(100);
    executeIntent(s, foe);
    expect(foe.hp).toBe(94);
    endTurn(s);
    expect(s.counter).toBeUndefined();
  });
  it('charges an unplayed curse penalty only while it remains in hand', () => {
    const s = setup(), hero = getHero(s), curse = card('curse', []);
    curse.endTurnPenalty = { hp: 2, energy: 1 };
    hero.pos = { x: 2, y: 0 };
    s.hand.push(curse);
    endTurn(s);
    expect([hero.hp, s.energy]).toEqual([62, 2]);
    expect(playCard(s, 0, s.units[1].pos)).toBe(true);
    endTurn(s);
    expect([hero.hp, s.energy]).toEqual([62, 3]);
  });
});
