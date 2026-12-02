import { describe, expect, it } from 'vitest';
import { vanguardCards } from '../cards/vanguard';
import { setTerrain } from '../elements';
import type { Intent, Tile, Unit } from '../types';
import { summonConstruct } from './constructs';
import { freeStep, freeStepCost, freeStepTargets, previewFreeStep, stepsToReach } from './freeStep';
import { endTurn, playCard } from './resolver';
import { cloneCombat, createCombat, getHero } from './state';

const center = { x: 1, y: 1 }, right = { x: 2, y: 1 }, up = { x: 1, y: 0 };
function foe(id: string, x: number, y: number, kind?: Intent['kind']): Unit {
  const name = { zh: id, en: id };
  return { id, name, templateId: id, kind: 'enemy', pos: { x, y }, hp: 40, maxHp: 40, block: 0,
    ...(kind && { intent: { name, kind, direction: 'left', amount: 8, range: 5 } }) };
}
const battle = (...enemies: Unit[]) => createCombat(913, { enemies, deck: [] });
const card = (id: string) => vanguardCards.find(c => c.id === id)!;

describe('tactical free step', () => {
  it('offers cardinal unoccupied cells at board edges, including defeated pieces’ cells', () => {
    const state = battle(foe('sentry', 0, 1), foe('remnant', 1, 0));
    getHero(state).pos = { x: 0, y: 0 };
    state.units[2].hp = 0;
    expect(state.freeSteps).toBe(1);
    expect(freeStepTargets(state)).toEqual([up]);
    const before = cloneCombat(state);
    for (const illegal of [center, { x: -1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1.5, y: 0 }]) {
      expect(freeStep(state, illegal)).toBe(false);
      expect(previewFreeStep(state, illegal)).toBeUndefined();
      expect(state).toEqual(before);
    }
    expect(freeStep(state, up)).toBe(true);
  });

  it('spends one step at zero energy without touching any card, then resets once on the next turn', () => {
    const state = createCombat(13);
    state.energy = 0;
    const piles = [state.hand.slice(), state.drawPile.slice(), state.discardPile.slice()];
    expect(freeStep(state, right)).toBe(true);
    expect([state.energy, state.freeSteps]).toEqual([0, 0]);
    expect([state.hand, state.drawPile, state.discardPile]).toEqual(piles);
    const after = cloneCombat(state);
    expect(freeStep(state, center)).toBe(false);
    expect(state).toEqual(after);
    endTurn(state);
    expect([state.turn, state.freeSteps]).toEqual([2, 1]);
  });

  it('movement cards can award an extra step, and unspent bonus steps expire at the turn boundary', () => {
    const state = battle(foe('sentry', 4, 1));
    state.hand = [card('dash')];
    expect(playCard(state, 0, { x: 3, y: 1 })).toBe(true);
    expect(state.freeSteps).toBe(2);
    expect(freeStep(state, right)).toBe(true);
    expect(freeStep(state, center)).toBe(true);
    state.hand = [card('dash')];
    expect(playCard(state, 0, { x: 3, y: 1 })).toBe(true);
    endTurn(state);
    expect(state.freeSteps).toBe(state.maxFreeSteps);
    expect(state.maxFreeSteps).toBe(1);
  });

  it('charges chill at departure and rejects an unaffordable step atomically', () => {
    const state = battle(foe('sentry', 4, 1));
    setTerrain(state, up, 'FROST');
    state.energy = 0;
    expect(previewFreeStep(state, up)).toMatchObject({ cost: 0, energyDelta: 0 });
    freeStep(state, up);
    expect(getHero(state).status?.chill).toBe(1);
    state.freeSteps++;
    expect(freeStepCost(state)).toBe(1);
    const before = cloneCombat(state);
    expect(freeStepTargets(state)).toEqual([]);
    expect(freeStep(state, center)).toBe(false);
    expect(state).toEqual(before);
    state.energy = 1;
    expect(previewFreeStep(state, center)).toMatchObject({ cost: 1, energyDelta: -1, remaining: 0 });
    expect(freeStep(state, center)).toBe(true);
    expect([state.energy, state.freeSteps]).toEqual([0, 0]);
  });

  const landings: { tile: Tile; hp: number; block: number; status?: Partial<NonNullable<Unit['status']>> }[] = [
    { tile: 'NORMAL', hp: 0, block: 0 }, { tile: 'SHOCK', hp: 0, block: 0 }, { tile: 'RUNE_AMP', hp: 0, block: 0 },
    { tile: 'FIRE', hp: 0, block: -4, status: { burn: 1 } }, { tile: 'POISON', hp: 0, block: 0, status: { poison: 1 } },
    { tile: 'FROST', hp: 0, block: 0, status: { chill: 1 } }, { tile: 'SPIKE', hp: -5, block: 0 },
    { tile: 'CHASM', hp: -20, block: 0 },
  ];
  it.each(landings)('matches actual entry on $tile, including statuses, energy, logs and final landing', ({ tile, hp, block, status }) => {
    const state = battle(foe('sentry', 4, 1));
    const hero = getHero(state);
    hero.block = 7;
    setTerrain(state, right, tile);
    const before = cloneCombat(state);
    const preview = previewFreeStep(state, right)!;
    expect(previewFreeStep(state, right)).toEqual(preview);
    expect(state).toEqual(before);
    const landing = tile === 'CHASM' ? center : right;
    expect(preview).toMatchObject({ from: center, destination: right, landing, terrain: tile, cost: 0, remaining: 0,
      outcome: 'active', freeStepsDelta: -1, blockDelta: block });
    expect(preview.units).toContainEqual(expect.objectContaining({ id: hero.id, hpDelta: hp,
      blockDelta: block, to: landing, statusAfter: status }));
    expect(freeStep(state, right)).toBe(true);
    expect(state.log.slice(before.log.length)).toEqual(preview.events);
    expect(hero.pos).toEqual(landing);
    expect([hero.hp - getHero(before).hp, hero.block - getHero(before).block, hero.status]).toEqual([hp, block, status]);
  });

  it('commits lethal terrain and suppresses further actions and posthumous enemy threats', () => {
    const state = battle(foe('raider', 4, 1, 'line'));
    getHero(state).hp = 20;
    setTerrain(state, right, 'CHASM');
    expect(previewFreeStep(state, right)).toMatchObject({ outcome: 'defeat', threatsAfter: [],
      units: [expect.objectContaining({ id: 'hero', lethal: true, hpDelta: -20 })] });
    expect(freeStep(state, right)).toBe(true);
    expect(state.outcome).toBe('defeat');
    expect(freeStepTargets(state)).toEqual([]);
  });
});

describe('evasion and step-to-reach forecasts', () => {
  it('reports both a ray escaped and a new attack entered, even when Block absorbs the entire hit', () => {
    const state = battle(foe('first', 4, 1, 'line'), foe('second', 3, 0, 'line'), foe('guard', 4, 2, 'guard'));
    getHero(state).block = 99;
    expect(previewFreeStep(state, up)).toMatchObject({ threatsBefore: ['first'], threatsAfter: ['second'] });
    const copy = cloneCombat(state);
    freeStep(copy, up);
    endTurn(copy);
    expect(copy.log).toContainEqual({ kind: 'damage', unitId: 'hero', amount: 0 });
  });

  it('resolves actual blockers, turret kills and an enemy pushing the hero into a subsequent ray', () => {
    const state = battle(foe('shover', 3, 1, 'push'), foe('column', 0, 2, 'line'));
    state.units[2].intent!.direction = 'up';
    expect(previewFreeStep(state, up)?.threatsBefore).toEqual(['shover', 'column']);
    summonConstruct(state, right, 'shield-pillar');
    expect(previewFreeStep(state, up)?.threatsBefore).toEqual(['shover']); // The pillar collides with the hero.
    state.units[1].intent!.kind = 'line';
    expect(previewFreeStep(state, up)?.threatsBefore).toEqual([]);
    const turretBattle = battle(foe('fragile', 3, 1, 'line'));
    turretBattle.units[1].hp = 4;
    summonConstruct(turretBattle, { x: 0, y: 1 }, 'turret');
    expect(previewFreeStep(turretBattle, up)?.threatsBefore).toEqual([]);
  });

  it('recognizes direct terrain painting even without immediate damage', () => {
    const state = battle(foe('painter', 4, 1, 'paint'));
    state.units[1].intent!.tile = 'FROST';
    expect(previewFreeStep(state, up)).toMatchObject({ threatsBefore: ['painter'], threatsAfter: [] });
  });

  it('marks only a real step that unlocks an enemy and accounts for lethal or bouncing terrain and lost energy', () => {
    const state = battle(foe('distant', 3, 1), foe('already', 1, 2));
    state.hand = [card('strike')];
    const before = cloneCombat(state);
    expect(stepsToReach(state, 0)).toEqual([{ step: right, targets: [{ x: 3, y: 1 }] }]);
    expect(state).toEqual(before);
    setTerrain(state, right, 'CHASM');
    expect(stepsToReach(state, 0)).toEqual([]);
    setTerrain(state, right, 'SPIKE');
    getHero(state).hp = 5;
    expect(stepsToReach(state, 0)).toEqual([]);
    getHero(state).hp = 40;
    getHero(state).status = { chill: 1 };
    state.energy = 1;
    expect(stepsToReach(state, 0)).toEqual([]);
    state.energy = 2;
    expect(stepsToReach(state, 0)).toEqual([{ step: right, targets: [{ x: 3, y: 1 }] }]);
    state.freeSteps = 0;
    expect(stepsToReach(state, 0)).toEqual([]);
  });

  it('finds newly affected foes for hero-centered cleave and piercing row attacks, and none for pure guard', () => {
    const state = battle(foe('near', 3, 1), foe('front', 3, 0), foe('rear', 4, 0));
    state.hand = [card('sweep'), card('iron-tide'), card('guard')];
    expect(stepsToReach(state, 0)).toEqual([{ step: right, targets: [{ x: 3, y: 1 }] }]);
    expect(stepsToReach(state, 1)).toEqual([{ step: up, targets: [{ x: 3, y: 0 }, { x: 4, y: 0 }] }]);
    expect(stepsToReach(state, 2)).toEqual([]);
    expect(stepsToReach(state, 3)).toEqual([]);
  });
});
