import { describe, expect, it } from 'vitest';
import { artificerCards } from './cards/artificer';
import { fuseCards } from './cards/fusion';
import { vanguardCards } from './cards/vanguard';
import { previewCardPlay } from './combat/preview';
import { playCard } from './combat/resolver';
import { createCombat, getHero } from './combat/state';
import { makeStarterEnemies } from './combat/starterEnemies';
import { heroes } from './heroes';
import { PRNG } from './prng';
import { availableNodes, createRun, enterRoom } from './run/runState';
import { deserializeRun, importRun, serializeRun, shareRun } from './run/serialization';
import { generateShop, rewardPool } from './run/shop';

describe('playable heroes', () => {
  it.each(heroes)('$id enters the map and combat with a persistent independent deck, identity, HP, and starting relic', hero => {
    const run = createRun(73, hero.id);
    expect(run.deck).toHaveLength(10);
    expect(run.deck.every(card => card.hero === hero.id)).toBe(true);
    expect(run.deck.some(card => card.type === 'attack')).toBe(true);
    expect(run.deck.some(card => card.effects.some(e => e.kind === 'BLOCK'))).toBe(true);
    expect(run.relics).toEqual([hero.starterRelic]);
    expect(run.hp).toBe(hero.maxHp);
    expect(run.deck).toEqual(hero.starterDeck());
    expect(enterRoom(run, availableNodes(run)[0].id)).toBe(true);
    const state = run.combat!;
    expect(getHero(state)).toMatchObject({ templateId: hero.id, name: hero.name, hp: hero.maxHp });
    expect(state.relics).toContain(hero.starterRelic);
    expect(importRun(shareRun(run))).toEqual(run);
    run.deck[0].effects[0].amount++;
    expect(run.deck).not.toEqual(createRun(73, hero.id).deck);
    const allowed = (id: string) => id === hero.id || id === 'neutral';
    expect(rewardPool(hero.id).every(card => allowed(card.hero))).toBe(true);
    expect(rewardPool(hero.id).some(card => card.hero === hero.id)).toBe(true);
    expect(generateShop(new PRNG(73),hero.id,run.relics).offers.every(offer => !offer.card || allowed(offer.card.hero))).toBe(true);
  });

  it('persists a deployed and charged starter construct and rejects invalid summon definitions and charge values', () => {
    const run = createRun(49,'artificer');
    expect(enterRoom(run, run.map[0].id)).toBe(true);
    const state = run.combat!;
    const deployIndex = state.hand.findIndex(c => c.id === 'glimmer-turret-card');
    expect(deployIndex).toBeGreaterThanOrEqual(0);
    expect(deserializeRun(serializeRun(run))).toEqual(run);
    expect(playCard(state, deployIndex, { x: 2, y: 0 })).toBe(true);
    state.hand = [artificerCards.find(card => card.id === 'charge-key')!];
    const turret = state.units.find(unit => unit.templateId === 'glimmer-turret')!;
    expect(turret.pos).toEqual({ x: 2, y: 0 });
    expect(playCard(state, 0, turret.pos)).toBe(true);
    expect(turret.charge).toBe(1);
    expect(deserializeRun(serializeRun(run))).toEqual(run);
    for (const charge of [-1, 2.5, '1']) expect(deserializeRun(JSON.stringify({ ...run, combat: {
      ...state, units: state.units.map(unit => unit.id === turret.id ? { ...unit, charge } : unit),
    } }))).toBeUndefined();
    const invalid = { ...run.deck[0], effects: [{ kind:'SUMMON', construct:'missing', amount:0 }] };
    expect(deserializeRun(JSON.stringify({ ...run, deck: [invalid] }))).toBeUndefined();
  });
});

describe('construct fusion targeting', () => {
  const card = (id: string) => artificerCards.find(c => c.id === id)!;

  it('adapts a construct catalyst to the new unit built by the first half', () => {
    const fused = fuseCards(card('hand-turret'), card('socket-booster'));
    const state = createCombat(8, { deck: [fused] });
    const pos = { x: 1, y: 0 };
    const preview = previewCardPlay(state, 0, pos)!;
    expect(playCard(state, 0, pos)).toBe(true);
    const turret = state.units.at(-1)!;
    expect(turret).toMatchObject({ pos, templateId: 'turret', charge: 2 });
    expect(preview.summons?.[0]).toMatchObject({ id: turret.id, pos, hp: turret.hp });
  });

  it('keeps the construct targeted for overcharge when the base pushes it out of its original cell', () => {
    const state = createCombat(12, { deck: [fuseCards(card('rail-nudge'), card('socket-booster'))],
      relics: ['clockwork-core'], enemies: [makeStarterEnemies()[2]] });
    expect(playCard(state, state.hand.findIndex(c => c.id === 'glimmer-turret-card'), { x: 2, y: 1 })).toBe(true);
    const turret = state.units.find(unit => unit.kind === 'construct')!;
    expect(playCard(state, 0, turret.pos)).toBe(true);
    expect(turret.pos).toEqual({ x: 3, y: 1 });
    expect(turret.charge).toBe(2);
  });

  it('places a summon catalyst near the struck enemy on an empty tile', () => {
    const state = createCombat(8, { deck: [fuseCards(vanguardCards[0], card('loose-core'))] });
    const enemy = state.units[1];
    enemy.pos = { x: 2, y: 1 };
    expect(playCard(state, 0, enemy.pos)).toBe(true);
    const core = state.units.at(-1)!;
    expect(core.templateId).toBe('explosive-core');
    expect(Math.abs(core.pos.x - enemy.pos.x) + Math.abs(core.pos.y - enemy.pos.y)).toBe(1);
    expect(enemy.hp).toBe(enemy.maxHp - 7);
  });
});
