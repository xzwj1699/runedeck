import { describe, expect, it } from 'vitest';
import { vanguardCards } from '../cards/vanguard';
import type { Card, EffectStep, TargetRule } from '../cards/types';
import { conductiveShock, setTerrain, tileAt } from '../elements';
import { moveUnit, push, swap } from '../grid';
import type { Unit } from '../types';
import { pulseConstructs, summonConstruct } from './constructs';
import { executeIntent, playCard, validTargets } from './resolver';
import { previewCardPlay } from './preview';
import { createCombat, getHero } from './state';

function foe(id: string, x: number, y: number): Unit {
  return { id, templateId: id, name: { zh: id, en: id }, pos: { x, y }, hp: 50, maxHp: 50, kind: 'enemy', block: 0 };
}
function fixture(...enemies: Unit[]) {
  return createCombat(51, { enemies: enemies.length ? enemies : [foe('test', 4, 1)], deck: [] });
}
function task(rule: TargetRule, ...effects: EffectStep[]): Card {
  return { ...vanguardCards[0], cost: 0, range: 'REACH_2', targeting: rule, effects };
}

describe('construct station and combat physics', () => {
  it('previews and summons one independent piece onto a legal empty tile', () => {
    const s = fixture(), pos = { x: 2, y: 1 };
    s.hand = [task('EMPTY_TILE', { kind: 'SUMMON', construct: 'turret', amount: 3 })];
    const preview = previewCardPlay(s, 0, pos)!;
    expect(preview.summons).toHaveLength(1);
    expect(s.units).toHaveLength(2);
    expect(playCard(s, 0, pos)).toBe(true);
    expect(s.units.at(-1)).toMatchObject(preview.summons![0]);
    expect(s.units.at(-1)?.hp).toBe(15);
    expect(summonConstruct(s, pos, 'turret')).toBeUndefined();
  });
  it('fires at only the nearest enemy in its row and gains two damage per charge', () => {
    const s = fixture(foe('far', 4, 1), foe('near', 3, 1), foe('other-row', 2, 0));
    const turret = summonConstruct(s, { x: 2, y: 1 }, 'turret')!;
    s.hand = [task('ANY_CONSTRUCT', { kind: 'OVERCHARGE', amount: 2 })];
    const projection = previewCardPlay(s, 0, turret.pos)!;
    expect(projection.units.find(u => u.id === turret.id)?.chargeDelta).toBe(2);
    expect(validTargets(s, 0)).toEqual([turret.pos]);
    playCard(s, 0, turret.pos);
    pulseConstructs(s);
    expect(s.units.slice(1, 4).map(u => u.hp)).toEqual([50, 42, 50]);
  });
  it('detonates a core in addition to normal collision damage even if impact destroys it', () => {
    const s = fixture(foe('hit', 3, 1), foe('adjacent', 2, 0));
    const core = summonConstruct(s, { x: 2, y: 1 }, 'explosive-core')!;
    core.hp = 3; core.charge = 1;
    push(s, core, 'right', 1);
    expect([core.hp, s.units[1].hp, s.units[2].hp]).toEqual([0, 35, 40]);
    expect(s.log.filter(e => e.kind === 'death' && e.unitId === core.id)).toHaveLength(1);
  });
  it('triggers the same explosion when the enemy is pushed into the core', () => {
    const s = fixture(foe('hit', 3, 1));
    const core = summonConstruct(s, { x: 2, y: 1 }, 'explosive-core')!;
    push(s, s.units[1], 'left', 1);
    expect([core.hp, s.units[1].hp]).toEqual([0, 37]);
  });
  it('a shield pillar intercepts both a beam and a sweep and reflects damage to the caster', () => {
    const s = fixture(), hero = getHero(s), enemy = s.units[1];
    const pillar = summonConstruct(s, { x: 2, y: 1 }, 'shield-pillar')!;
    pillar.charge = 1;
    for (const kind of ['line', 'sweep'] as const) {
      enemy.intent = { kind, name: enemy.name, amount: 5, range: 5, direction: 'left' };
      executeIntent(s, enemy);
    }
    expect([pillar.hp, enemy.hp, hero.hp]).toEqual([6, 42, hero.maxHp]);
    moveUnit(s, pillar, { x: 2, y: 0 });
    executeIntent(s, enemy);
    expect(hero.hp).toBe(hero.maxHp - 5);
  });
  it('fire on spawn burns constructs and connected shock tiles conduct through them', () => {
    const s = fixture(), pos = { x: 2, y: 0 };
    setTerrain(s, pos, 'FIRE');
    const turret = summonConstruct(s, pos, 'turret')!;
    expect([turret.hp, turret.status?.burn]).toEqual([8, 1]);
    setTerrain(s, pos, 'SHOCK');
    const other = { x: 3, y: 0 };
    setTerrain(s, other, 'SHOCK');
    const coil = summonConstruct(s, other, 'shock-coil')!;
    conductiveShock(s, pos);
    expect([turret.hp, coil.hp]).toEqual([3, 6]);
    pulseConstructs(s);
    expect([turret.hp, coil.hp]).toEqual([0, 3]);
  });
  it('frost beacons chill adjacent enemies and support swapping into a better formation', () => {
    const s = fixture(foe('near', 3, 1)), hero = getHero(s);
    const beacon = summonConstruct(s, { x: 2, y: 1 }, 'frost-beacon')!;
    pulseConstructs(s);
    expect([s.units[1].hp, s.units[1].status?.chill, tileAt(s, s.units[1].pos)]).toEqual([49, 1, 'FROST']);
    expect(swap(s, hero, beacon)).toBe(true);
    pulseConstructs(s);
    expect(s.units[1].hp).toBe(49);
  });
  it('manual detonation consumes all living friendly devices, predicting chained damage exactly', () => {
    const s = fixture(foe('near', 3, 1)), pos = getHero(s).pos;
    const a = summonConstruct(s, { x: 2, y: 1 }, 'turret')!;
    const b = summonConstruct(s, { x: 3, y: 0 }, 'explosive-core')!;
    b.charge = 2;
    s.hand = [task('SELF', { kind: 'DETONATE_CONSTRUCTS', amount: 4 })];
    const projection = previewCardPlay(s, 0, pos)!;
    expect(projection.units.find(u => u.id === 'near')?.hpDelta).toBe(-18);
    expect(projection.units.filter(u => u.lethal)).toHaveLength(2);
    playCard(s, 0, pos);
    expect([a.hp, b.hp, s.units[1].hp]).toEqual([0, 0, 32]);
  });
  it.each(['row', 'cross'] as const)('paints exactly the %s shape with deterministic clipping at the board edge', shape => {
    const s = fixture(), pos = { x: 0, y: 0 };
    s.hand = [task('ANY_TILE', { kind: 'SET_TILE', tile: 'RUNE_AMP', amount: 0, shape })];
    const preview = previewCardPlay(s, 0, pos)!;
    playCard(s, 0, pos);
    expect(preview.tiles).toHaveLength(shape === 'row' ? 5 : 3);
    for (const t of preview.tiles) expect(tileAt(s, t.pos)).toBe('RUNE_AMP');
  });
});
