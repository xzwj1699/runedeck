import { describe, it, expect } from 'vitest';
import { vanguardCards } from '../../cards/vanguard';
import { setTerrain, tileAt } from '../../elements';
import type { Intent, Unit } from '../../types';
import { previewCardPlay } from '../preview';
import { playCard } from '../resolver';
import { cloneCombat, createCombat, getHero, refreshOutcome } from '../state';
import { enemyCatalog, makeEnemy } from './catalog';
import { executeIntent, intentDescription, intentTiles } from './intents';

function setup(id = 'raider') {
  const state = createCombat(9, { enemies: [makeEnemy(enemyCatalog.get(id)!, { x: 4, y: 1 })] });
  return { s: state, hero: getHero(state), foe: state.units[1] };
}
function stance(unit: Unit, kind: Intent['kind'], amount: number, range = 5): void {
  unit.intent = { kind, direction: 'left', amount, range, name: { zh: '试', en: 'Trial' } };
}

describe('telegraphed intent execution', () => {
  it('charges through intervening hazards and strikes only the first occupied tile', () => {
    const { s, hero, foe } = setup();
    setTerrain(s, { x: 3, y: 1 }, 'SPIKE');
    stance(foe, 'charge', 5);
    expect(intentTiles(s, foe)).toEqual([{ x: 3, y: 1 }, { x: 2, y: 1 }, hero.pos]);
    executeIntent(s, foe);
    expect([foe.pos.x, foe.hp, hero.hp]).toEqual([2, foe.maxHp - 5, hero.maxHp - 5]);
  });
  it('the shove hits an ally first and can knock it onto another unit', () => {
    const { s, hero, foe } = setup();
    const ally = { ...foe, id: 'blocker', pos: { x: 2, y: 1 } };
    s.units.push(ally);
    stance(foe, 'push', 2);
    executeIntent(s, foe);
    expect([ally.hp, hero.hp]).toEqual([ally.maxHp - 7, hero.maxHp - 5]);
  });
  it('an intervening pillar stops both multi-tile sweeps and the three-tile slam', () => {
    const { s, hero, foe } = setup('monolith-warden');
    executeIntent(s, foe);
    const pillar = s.units[2];
    expect(pillar.templateId).toBe('rock-pillar');
    for (const kind of ['line', 'sweep'] as const) {
      stance(foe, kind, 3, 3);
      expect(intentTiles(s, foe)).toEqual([pillar.pos]);
      executeIntent(s, foe);
    }
    expect([pillar.hp, hero.hp]).toEqual([4, hero.maxHp]);
    foe.hp = 0;
    refreshOutcome(s);
    expect([pillar.hp, s.outcome]).toEqual([0, 'victory']);
  });
  it('limits summons and continues battle while an independent minion survives', () => {
    const { s, foe } = setup();
    stance(foe, 'summon', 5);
    executeIntent(s, foe);
    expect(intentTiles(s, foe)).toEqual([]);
    executeIntent(s, foe);
    expect(s.units).toHaveLength(3);
    foe.hp = 0;
    refreshOutcome(s);
    expect(s.outcome).toBe('active');
    s.units[2].hp = 0;
    refreshOutcome(s);
    expect(s.outcome).toBe('victory');
  });
  it('alternates full fire and frost floods, leaving the caster as a reaction target', () => {
    const { s, hero, foe } = setup('twin-crucible');
    expect(intentTiles(s, foe)).toHaveLength(5);
    executeIntent(s, foe);
    expect([tileAt(s, foe.pos), tileAt(s, hero.pos), hero.hp]).toEqual(['FIRE', 'FIRE', hero.maxHp - 4]);
    foe.intent!.tile = 'FROST';
    executeIntent(s, foe);
    expect([tileAt(s, foe.pos), hero.hp, foe.hp]).toEqual(['FROST', hero.maxHp - 14, foe.maxHp]);
  });
  it('rotates runes and creates an owner-bound sigil mimic', () => {
    const { s, foe } = setup('astral-grandmaster');
    setTerrain(s, { x: 4, y: 0 }, 'SPIKE');
    stance(foe, 'shift', 0);
    executeIntent(s, foe);
    expect([tileAt(s, { x: 0, y: 0 }), tileAt(s, foe.pos)]).toEqual(['SPIKE', 'RUNE_AMP']);
    stance(foe, 'mirror', 7);
    s.lastSigil = 'CHILL';
    executeIntent(s, foe);
    const mirror=s.units.find(unit=>unit.templateId==='sigil-mirror')!;
    expect(mirror).toMatchObject({ ownerId: foe.id, templateId: 'sigil-mirror', intent: { kind: 'paint', tile: 'FROST' } });
    foe.hp = 0;
    refreshOutcome(s);
    expect(mirror.hp).toBe(0);
  });
  it('positions paint at the first unit and buffs allies only, with a strength cap', () => {
    const { s, hero, foe } = setup();
    stance(foe, 'paint', 0);
    foe.intent!.tile = 'POISON';
    expect(intentTiles(s, foe)).toEqual([hero.pos]);
    executeIntent(s, foe);
    expect(hero.status?.poison).toBe(1);
    stance(foe, 'buff', 4);
    executeIntent(s, foe); executeIntent(s, foe);
    expect([foe.strength, hero.strength]).toEqual([6, undefined]);
    stance(foe, 'line', 3);
    expect(intentDescription(s, foe).en).toContain('9 damage');
    executeIntent(s, foe);
    expect(hero.hp).toBe(hero.maxHp - 9);
  });
  it('area attack hits adjacent allies and enemies in the announced Manhattan radius', () => {
    const { s, hero, foe } = setup();
    const ally = { ...foe, id: 'ally', pos: { x: 4, y: 0 } };
    s.units.push(ally);
    stance(foe, 'area', 4, 1);
    executeIntent(s, foe);
    expect([ally.hp, hero.hp, foe.hp]).toEqual([ally.maxHp - 4, hero.maxHp, foe.maxHp]);
  });
  it.each(['monolith-warden', 'twin-crucible', 'astral-grandmaster'])('%s transitions at half HP exactly once under clone-and-play', id => {
    const { s, foe } = setup(id);
    getHero(s).pos = { x: foe.pos.x - 1, y: foe.pos.y };
    s.hand = [vanguardCards[0]];
    foe.hp = Math.floor(foe.maxHp / 2) + 1;
    const expected = cloneCombat(s);
    const preview = previewCardPlay(s, 0, foe.pos)!;
    expect(preview.events.filter(e => e.kind === 'phase')).toHaveLength(1);
    expect(foe.phase).toBe(1);
    playCard(s, 0, foe.pos); playCard(expected, 0, foe.pos);
    expect(s).toEqual(expected);
    refreshOutcome(s);
    expect(foe.phase).toBe(2);
    expect(s.log.filter(e => e.kind === 'phase')).toHaveLength(1);
  });
  it.each([[1,5],[2,8]] as const)('forecasts boss thorns once per damaging play in phase %i', (phase, amount) => {
    const { s, hero, foe } = setup('astral-grandmaster');
    foe.phase = phase;
    hero.pos = { x: 3, y: 1 };
    hero.block = 3;
    s.hand = [{ ...vanguardCards[0], effects: [{ kind:'DAMAGE', amount:3 }, { kind:'DAMAGE', amount:3 }] }];
    const forecast = previewCardPlay(s, 0, foe.pos)!;
    const start = s.log.length;
    expect(playCard(s, 0, foe.pos)).toBe(true);
    expect(s.log.slice(start)).toEqual(forecast.events);
    expect(s.log.filter(e => e.kind === 'affix' && e.detail === 'barbed')).toEqual([
      expect.objectContaining({ unitId:foe.id, amount }),
    ]);
    expect(hero.hp).toBe(hero.maxHp - amount + 3);
  });
  it('armored guards, barbed retaliates once per card and volatile explodes on death', () => {
    const armor = setup('basalt-bailiff');
    executeIntent(armor.s, armor.foe);
    expect(armor.foe.block).toBe(3);
    const barbed = setup('thorn-jailer');
    barbed.hero.pos = { x: 3, y: 1 };
    barbed.s.hand = [{ ...vanguardCards[0], effects: [{ kind: 'DAMAGE', amount: 2 }, { kind: 'DAMAGE', amount: 2 }] }];
    playCard(barbed.s, 0, barbed.foe.pos);
    expect(barbed.hero.hp).toBe(barbed.hero.maxHp - 2);
    const volatile = setup('powder-chief');
    volatile.hero.pos.x = 3; volatile.foe.hp = 1;
    volatile.s.hand = [vanguardCards[0]];
    const preview = previewCardPlay(volatile.s, 0, volatile.foe.pos)!;
    expect(preview.units.find(u => u.id === 'hero')?.hpDelta).toBe(-4);
    playCard(volatile.s, 0, volatile.foe.pos);
    expect([volatile.hero.hp, volatile.s.outcome]).toEqual([volatile.hero.maxHp - 4, 'victory']);
  });
});
