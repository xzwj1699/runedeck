import { describe, expect, it } from 'vitest';
import { damage, firstInLine, inBounds, moveUnit, pull, push, swap, toward, unitAt } from '../grid';
import type { BoardState, Unit } from '../types';

function unit(id: string, x: number, y = 1): Unit {
  return { id, templateId: id, kind: 'enemy', name: { zh: id, en: id }, pos: { x, y }, hp: 18, maxHp: 18, block: 0 };
}

function board(...units: Unit[]): BoardState {
  return { units, log: [] };
}

describe('tactical grid', () => {
  it('contains exactly 15 integral tiles', () => {
    const cells = Array.from({ length: 35 }, (_, i) => ({ x: (i % 7) - 1, y: Math.floor(i / 7) - 1 }));
    expect(cells.filter(inBounds)).toHaveLength(15);
    expect(inBounds({ x: 1.5, y: 1 })).toBe(false);
  });

  it('stops at the wall and deals four damage once per push', () => {
    const a = unit('ram', 2);
    const state = board(a);
    push(state, a, 'right', 8);
    expect(a.pos).toEqual({ x: 4, y: 1 });
    expect(a.hp).toBe(14);
    expect(state.log.map(e => e.kind)).toEqual(['move', 'move', 'collision', 'damage']);
  });

  it('deals five collision damage to both units, absorbed by their own block', () => {
    const a = unit('ram', 2);
    const b = unit('pillar', 3);
    b.block = 3;
    push(board(a, b), a, 'right', 2);
    expect([a.hp, b.hp, b.block]).toEqual([13, 16, 0]);
    expect([a.pos.x, b.pos.x]).toEqual([2, 3]);
  });

  it('domino transmits one step through a line of units', () => {
    const a = unit('ram', 1);
    const b = unit('scout', 2);
    const c = unit('sniper', 3);
    const state = board(a, b, c);
    push(state, a, 'right', 2, true);
    expect(state.units.map(u => u.pos.x)).toEqual([2, 3, 4]);
    expect(state.units.map(u => u.hp)).toEqual([13, 8, 13]);
    expect(state.log.filter(e => e.kind === 'collision')).toHaveLength(2);
  });

  it('domino cannot stack surviving units against a wall', () => {
    const a = unit('ram', 3);
    const b = unit('scout', 4);
    push(board(a, b), a, 'right', 20, true);
    expect([a.pos.x, b.pos.x, b.hp]).toEqual([3, 4, 9]);
  });

  it('pulls toward an anchor and swaps both positions atomically', () => {
    const hero = unit('hero', 0);
    const a = unit('ram', 4);
    const state = board(a, hero);
    pull(state, a, hero.pos, 2);
    expect(a.pos.x).toBe(2);
    expect(toward({ x: 0, y: 0 }, { x: 1, y: 1 })).toBe('right');
    expect(swap(state, a, hero)).toBe(true);
    expect([a.pos.x, hero.pos.x]).toEqual([0, 2]);
    expect(moveUnit(state, a, hero.pos)).toBe(false);
  });

  it('redirection can miss the hero or cause friendly fire on a new row', () => {
    const hero = unit('hero', 1);
    const archer = unit('archer', 4);
    const ally = unit('ally', 1, 0);
    const state = board(hero, archer, ally);
    expect(firstInLine(state, archer.pos, 'left')).toBe(hero);
    push(state, archer, 'up', 1);
    expect(firstInLine(state, archer.pos, 'left', 2)).toBeUndefined();
    expect(firstInLine(state, archer.pos, 'left')).toBe(ally);
  });

  it('records lethal damage once and releases the tile', () => {
    const a = unit('scout', 2);
    a.block = 9;
    const state = board(a);
    expect(damage(state, a, 100, true)).toBe(18);
    expect(damage(state, a, 100)).toBe(0);
    expect(a.block).toBe(9);
    expect(unitAt(state, a.pos)).toBeUndefined();
    expect(state.log.map(e => e.kind)).toEqual(['damage', 'death']);
  });
});
