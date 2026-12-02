import { describe, expect, it } from 'vitest';
import { attackAmount, blockAmount, conductiveShock, moveSurcharge, paintTile, setTerrain, tileAt, turnEndTerrain, turnStartTerrain } from '../elements';
import { damage, moveUnit, push, swap } from '../grid';
import type { BoardState, Unit } from '../types';

function pawn(id = 'a', x = 1, y = 1): Unit {
  return { id, templateId: id, kind: 'enemy', name: { zh: id, en: id }, pos: { x, y }, block: 0, hp: 50, maxHp: 50 };
}
function board(...units: Unit[]): BoardState { return { units, log: [] }; }

describe('persistent terrain', () => {
  it('defaults to stone, with unchanged damage, block and movement cost', () => {
    const a = pawn();
    const s = board(a);
    expect([tileAt(s, a.pos), attackAmount(s, a, 8), blockAmount(s, a, 8), moveSurcharge(a)])
      .toEqual(['NORMAL', 8, 8, 0]);
  });
  it('burns on entry and turn end, then ticks burn stacks', () => {
    const a = pawn(), s = board(a), to = { x: 2, y: 1 };
    setTerrain(s, to, 'FIRE');
    moveUnit(s, a, to);
    turnEndTerrain(s, a);
    expect([a.hp, a.status?.burn]).toEqual([42, 2]);
    turnStartTerrain(s, a);
    expect([a.hp, a.status?.burn]).toEqual([40, 1]);
  });
  it('chills on crossing a frost tile and expires after the affected turn', () => {
    const a = pawn(), s = board(a);
    setTerrain(s, { x: 2, y: 1 }, 'FROST');
    push(s, a, 'right', 2);
    expect([a.pos.x, attackAmount(s, a, 8), moveSurcharge(a)]).toEqual([3, 6, 1]);
    turnEndTerrain(s, a);
    expect(moveSurcharge(a)).toBe(0);
  });
  it('conducts only through orthogonally connected tiles, once per unit even within a cycle', () => {
    const a = pawn('a', 1, 0), b = pawn('b', 2, 1), c = pawn('c', 3, 2);
    const s = board(a, b, c);
    for (const pos of [a.pos, b.pos, c.pos, { x: 1, y: 1 }, { x: 2, y: 0 }]) setTerrain(s, pos, 'SHOCK');
    conductiveShock(s, a.pos);
    expect(s.units.map(u => u.hp)).toEqual([45, 45, 50]);
  });
  it('poisons on entry and end; poison ticks its stack size and decays by one', () => {
    const a = pawn(), s = board(a), to = { x: 1, y: 0 };
    setTerrain(s, to, 'POISON');
    moveUnit(s, a, to);
    turnEndTerrain(s, a);
    turnStartTerrain(s, a);
    expect([a.hp, a.status?.poison]).toEqual([48, 1]);
  });
  it('pierces block on spikes when swapping, once for each arriving unit', () => {
    const a = pawn('a', 1), b = pawn('b', 2), s = board(a, b);
    setTerrain(s, b.pos, 'SPIKE');
    setTerrain(s, a.pos, 'FIRE');
    a.block = 7;
    swap(s, a, b);
    expect([a.hp, a.block, b.hp, b.status?.burn]).toEqual([45, 7, 46, 1]);
  });
  it('adds three attack and block from a rune amplifier', () => {
    const a = pawn(), s = board(a);
    setTerrain(s, a.pos, 'RUNE_AMP');
    expect([attackAmount(s, a, 3), blockAmount(s, a, 4)]).toEqual([6, 7]);
  });
  it('kills ordinary enemies in a chasm regardless of armor and awards gold once', () => {
    const a = pawn(), s = board(a);
    a.block = 99;
    setTerrain(s, { x: 2, y: 1 }, 'CHASM');
    push(s, a, 'right', 3);
    push(s, a, 'right', 3);
    expect([a.hp, s.bonusGold, a.pos.x]).toEqual([0, 5, 2]);
  });
  it('deals twenty to bosses and stops remaining push steps on the ledge', () => {
    const a = pawn(), s = board(a);
    a.boss = true;
    setTerrain(s, { x: 2, y: 1 }, 'CHASM');
    push(s, a, 'right', 3);
    expect([a.hp, a.pos.x, s.bonusGold]).toEqual([30, 1, undefined]);
    expect(s.log.at(-1)?.detail).toBe('bounce');
  });
});

describe('reaction matrix', () => {
  it('melts ice with fire for ten bonus damage and clears chill', () => {
    const a = pawn(), s = board(a);
    paintTile(s, a.pos, 'FROST');
    paintTile(s, a.pos, 'FIRE');
    expect([a.hp, a.status?.chill, tileAt(s, a.pos)]).toEqual([36, undefined, 'FIRE']);
    expect(s.log.filter(e => e.kind === 'reaction').map(e => e.detail)).toEqual(['MELT']);
  });
  it('consumes incoming frost against an already burning unit away from a fire tile', () => {
    const a = pawn(), s = board(a);
    a.status = { burn: 1 };
    paintTile(s, a.pos, 'FROST');
    expect([a.hp, a.status.chill, tileAt(s, a.pos)]).toEqual([40, undefined, 'NORMAL']);
  });
  it('superconduct strips all cross-shaped armor and applies vulnerable two', () => {
    const a = pawn(), b = pawn('b', 1, 0), c = pawn('c', 0, 0), s = board(a, b, c);
    for (const unit of s.units) unit.block = 20;
    setTerrain(s, a.pos, 'FROST');
    paintTile(s, a.pos, 'SHOCK');
    expect(s.units.map(u => [u.block, u.status?.vulnerable])).toEqual([[0, 2], [0, 2], [20, undefined]]);
    expect(damage(s, b, 6)).toBe(9);
    expect(s.log.some(e => e.detail === 'SUPERCONDUCT')).toBe(true);
  });
  it('detonates exactly twice the poison stacks across the cross and consumes the stacks', () => {
    const a = pawn(), b = pawn('b', 2), c = pawn('c', 2, 0), s = board(a, b, c);
    a.status = { poison: 3 };
    paintTile(s, a.pos, 'FIRE');
    expect([a.status.poison, a.hp, b.hp, c.hp]).toEqual([undefined, 40, 44, 50]);
    expect(s.log.some(e => e.detail === 'DETONATE')).toBe(true);
  });
  it('overloads around the center and pushes adjacent units away in distinct directions', () => {
    const a = pawn('a', 2), b = pawn('b', 1), c = pawn('c', 3), s = board(a, b, c);
    setTerrain(s, a.pos, 'SHOCK');
    paintTile(s, a.pos, 'FIRE');
    expect([a.hp, b.hp, c.hp, b.pos.x, c.pos.x]).toEqual([40, 44, 44, 0, 4]);
    expect(s.log.some(e => e.detail === 'OVERLOAD')).toBe(true);
  });
  it('shatters for eight against a wall and ten against each unit in a collision', () => {
    const a = pawn('a', 4), b = pawn('b', 3), s = board(a, b);
    a.status = { chill: 1 };
    push(s, a, 'right', 1);
    push(s, b, 'right', 1);
    expect([a.hp, b.hp]).toEqual([32, 40]);
    expect(s.log.filter(e => e.detail === 'SHATTER')).toHaveLength(2);
  });
});
