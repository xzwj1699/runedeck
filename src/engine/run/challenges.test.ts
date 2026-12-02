import { describe, expect, it } from 'vitest';
import { endTurn, playCard } from '../combat/resolver';
import { heroes } from '../heroes';
import { getHero } from '../combat/state';
import { vanguardCards } from '../cards/vanguard';
import { push } from '../grid';
import { ascensions, dailyChallenge, difficulty, mutators, validDailyDate, type MutatorId } from './challenges';
import type { RoomType } from './mapGen';
import { createRun, enterRoom, finishBattle, forgeFuse, rest, takeReward, type RunState } from './runState';
import { deserializeRun, importRun, shareRun } from './serialization';

function enter(run: RunState, type: RoomType): RunState {
  const node = run.map[0]; node.type = type;
  expect(enterRoom(run, node.id)).toBe(true);
  return run;
}
function at(level: number, type?: RoomType) {
  const run = createRun(155, 'vanguard', { ascension: level });
  return type ? enter(run, type) : run;
}
function clearBattle(run: RunState) {
  run.combat!.outcome = 'victory';
  expect(finishBattle(run)).toBe(true);
  return run.reward!;
}
function dateWith(id: MutatorId): string {
  for (let month = 1; month <= 12; month++) {
    for (let day = 1; day <= 28; day++) {
      const date = '2026' + String(month).padStart(2, '0') + String(day).padStart(2, '0');
      if (dailyChallenge(date).mutators.includes(id)) return date;
    }
  }
  throw new Error('No fixture date found');
}
const daily = (id: MutatorId, type?: RoomType) => {
  const run = createRun(0, 'vanguard', { daily: dateWith(id) });
  return type ? enter(run, type) : run;
};

describe('calendar challenge', () => {
  it('uses a valid local Gregorian YYYYMMDD key, handles centuries, and never reads a system clock', () => {
    expect(validDailyDate('20000229')).toBe(true);
    for (const date of ['19000229', '20260229', '20260200', '20261232', '2026-12-02', '20261301']) {
      expect(() => dailyChallenge(date)).toThrow(RangeError);
    }
  });
  it('chooses exactly two unique, repeatable modifiers, with a shared seed across all heroes', () => {
    expect(Object.keys(mutators)).toHaveLength(8);
    for (const id of Object.keys(mutators) as MutatorId[]) {
      const date = dateWith(id), a = dailyChallenge(date);
      expect(a).toEqual(dailyChallenge(date));
      expect(new Set(a.mutators).size).toBe(2);
      for (const { id: hero } of heroes) {
        const run = createRun(1, hero, { daily: date, ascension: 10 });
        expect([run.seed, run.daily, run.ascension]).toEqual([Number(date), a, 0]);
        expect(run).toEqual(createRun(31337, hero, { daily: date }));
      }
    }
  });
  it('makes all fifteen battle tiles conductive', () => {
    expect(daily('conduit', 'battle').combat!.tiles).toEqual(Array<string>(15).fill('SHOCK'));
  });
  it('doubles both actual wall impact and Shatter damage', () => {
    const state = daily('impact', 'battle').combat!, enemy = state.units[1];
    enemy.pos = { x: 4, y: 1 }; enemy.hp = 50; enemy.maxHp = 50; enemy.block = 0;
    state.tiles[9] = 'NORMAL';
    push(state, enemy, 'right', 1);
    expect(enemy.hp).toBe(42);
    enemy.status = { chill: 1 };
    push(state, enemy, 'right', 1);
    expect(enemy.hp).toBe(26);
  });
  it('opens a functioning forge at the starting node', () => {
    const run = daily('forge');
    expect(run.map[0].type).toBe('forge');
    enterRoom(run, run.map[0].id);
    expect(forgeFuse(run, 0, 1)).toBe(true);
  });
  it('starts battles and every subsequent turn with four energy', () => {
    const state = daily('surge', 'battle').combat!;
    expect([state.energy, state.maxEnergy]).toEqual([4, 4]);
    state.energy = 0;
    endTurn(state);
    expect([state.turn, state.energy]).toEqual([2, 4]);
  });
  it('adds forty gold and a separately seeded starting heirloom', () => {
    expect(daily('purse').gold).toBe(105);
    const one = daily('heirloom'), another = createRun(1, 'artificer', { daily: one.daily!.date });
    expect(one.relics).toHaveLength(2);
    expect(another.relics[1]).toBe(one.relics[1]);
  });
  it('imprints the first starter card and actually draws when played', () => {
    const run = daily('swift', 'battle'), state = run.combat!;
    expect(run.deck[0].sigils).toContain('SWIFT');
    state.units[1].pos = { x: 2, y: 1 };
    state.hand = [run.deck[0]];
    state.drawPile = [vanguardCards[0]];
    expect(playCard(state, 0, state.units[1].pos)).toBe(true);
    expect(state.hand.length).toBe(1);
  });
  it('credits ten extra gold after victory', () => {
    const run = daily('bounty', 'battle'), baseline = createRun(run.seed);
    enter(baseline, 'battle');
    expect(clearBattle(run).gold - clearBattle(baseline).gold).toBe(10);
  });
});

describe('cumulative ascension and saves', () => {
  it('validates ten contiguous difficulty levels', () => {
    expect(ascensions.map(a => a.level)).toEqual([1,2,3,4,5,6,7,8,9,10]);
    for (const invalid of [-1, 11, 1.5, NaN]) expect(() => difficulty(invalid)).toThrow(RangeError);
  });
  it('applies A1 enemy vitality, A2 toll, A3 enemy strength and A4 hero health cumulatively', () => {
    const hp = at(0, 'battle').combat!.units[1].maxHp;
    for (let level = 0; level <= 10; level++) {
      const r = at(level, 'battle'), enemy = r.combat!.units[1];
      expect(enemy.maxHp).toBe(level >= 1 ? Math.ceil(hp * 120 / 100) : hp);
      expect(r.gold).toBe(level >= 2 ? 53 : 65);
      expect(enemy.strength ?? 0).toBe(level >= 3 ? 3 : 0);
      expect(r.maxHp).toBe(level >= 4 ? 57 : 64);
    }
  });
  it('applies A5 prices and A6 camp healing to actual transactions', () => {
    const lower = at(4, 'shop').shop!, higher = at(5, 'shop').shop!;
    expect(higher.offers.map(o => o.price)).toEqual(lower.offers.map(o => Math.ceil(o.price * 1.2)));
    for (const level of [5, 6]) {
      const r = at(level, 'campfire'); r.hp = 1;
      expect(rest(r)).toBe(true);
      expect(r.hp).toBe(1 + Math.ceil(r.maxHp * (level === 6 ? .2 : .3)));
    }
  });
  it('boosts A7 elite HP beyond normal encounters and reduces A8 gold', () => {
    const elite = at(0, 'elite').combat!.units[1].maxHp;
    expect(at(7, 'elite').combat!.units[1].maxHp).toBe(Math.ceil(elite * 144 / 100));
    expect(clearBattle(at(7, 'battle')).gold - clearBattle(at(8, 'battle')).gold).toBe(6);
  });
  it('limits A9 act healing and strengthens A10 bosses only', () => {
    for (const level of [8, 9, 10]) {
      const r = at(level, 'boss'), foe = r.combat!.units[1];
      expect(foe.strength).toBe(level === 10 ? 7 : 3);
      const base = at(0, 'boss').combat!.units[1].maxHp;
      expect(foe.maxHp).toBe(Math.ceil(base * (level === 10 ? 162 : 120) / 100));
      getHero(r.combat!).hp = 1;
      clearBattle(r); takeReward(r, null);
      expect([r.act, r.hp]).toEqual([2, 1 + Math.ceil(r.maxHp * (level >= 9 ? .125 : .25))]);
    }
  });
  it('round trips challenge fights; migrates pre-challenge saves and rejects forged daily metadata', () => {
    const r = daily('impact', 'battle'), old = at(0, 'battle');
    expect(importRun(shareRun(r))).toEqual(r);
    const { ascension: _legacy, ...legacy } = old;
    expect(deserializeRun(JSON.stringify(legacy))).toEqual(old);
    for (const bad of [{ ...r, seed: 999 }, { ...r, ascension: 1 }, { ...r, daily: { ...r.daily, mutators: ['purse','purse'] } }]) {
      expect(deserializeRun(JSON.stringify(bad))).toBeUndefined();
    }
  });
});
