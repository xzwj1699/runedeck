import { describe, expect, it } from 'vitest';
import { matchResonance } from '../cards/resonances';
import { copyCard } from '../cards/types';
import { vanguardCards } from '../cards/vanguard';
import { endTurn, playCard } from '../combat/resolver';
import { cloneCombat, createCombat, getHero } from '../combat/state';
import { relicCatalog, relicPool, relics, starterRelics } from '../relics/catalog';
import { triggerRelics } from '../relics/hooks';
import type { CombatEvent } from '../types';

describe('relic library', () => {
  it('has 72 distinct relics, five tiers, unique bilingual names and four exclusive starters', () => {
    expect(relicCatalog.size).toBe(72);
    expect(new Set(relics.map(r => r.name.zh)).size).toBe(72);
    expect(new Set(relics.map(r => r.description.en)).size).toBe(72);
    expect(new Set(relics.map(r => r.rarity)).size).toBe(5);
    expect(relicPool()).toHaveLength(68);
    for (const id of Object.values(starterRelics)) expect(relicPool().some(r => r.id === id)).toBe(false);
    const shops = relicPool('shop');
    expect(relicPool('shop', [shops[0].id])).toEqual(shops.slice(1));
  });
  it.each(relics.filter(r=>r.hook!=='passive' && r.id!=='pocket-crucible').map(r => [r.id, r] as const))('%s grants the stated gains only on its configured hook', (_, relic) => {
    const state = createCombat(42), hero = getHero(state);
    state.relics = [relic.id];
    state.energy = 0; hero.hp = 20;
    state.hand = [];
    const card = copyCard(vanguardCards[0]);
    if (relic.filter === 'skill' || relic.filter === 'power') card.type = relic.filter;
    if (relic.filter === 'longShot') card.range = 'HERO_ROW';
    if (relic.filter === 'mythic') card.mythic = true;
    if (relic.filter === 'resonant') card.resonance = matchResonance(card,card)!;
    if (relic.filter === 'fused') card.rarity = 'fused';
    const event: CombatEvent = { kind: 'reaction', detail: relic.filter };
    const before = cloneCombat(state);
    triggerRelics(state, relic.hook === 'onTurnStart' ? 'onTurnEnd' : 'onTurnStart', { card, event });
    expect(state).toEqual(before);
    triggerRelics(state, relic.hook, { card, event });
    const reward = relic.rewards;
    const enemy = state.units[1];
    expect(hero.block).toBe(reward.block ?? 0);
    expect(hero.hp - 20).toBe(reward.heal ?? 0);
    expect(state.energy).toBe(reward.energy ?? 0);
    expect(state.hand.length).toBe((reward.draw ?? 0) + (reward.turret ?? 0));
    expect(state.bonusGold ?? 0).toBe(reward.gold ?? 0);
    expect(state.freeSteps - before.freeSteps).toBe(reward.step ?? 0);
    expect(state.counter ?? 0).toBe(reward.counter ?? 0);
    expect(enemy.status?.chill ?? 0).toBe(reward.chill ?? 0);
    expect(enemy.status?.poison ?? 0).toBe(reward.poison ?? 0);
    expect(state.hand.filter(c => c.id === 'glimmer-turret-card')).toHaveLength(reward.turret ?? 0);
    if (relic.limit) {
      const once = cloneCombat(state);
      triggerRelics(state, relic.hook, { card, event });
      expect(state).toEqual(once);
    }
  });
});

describe('combat hook integration', () => {
  it('grants the bracer exactly once, and isolates the per-battle gate when previewing', () => {
    const state = createCombat(1, { relics: ['iron-bracer'] });
    const shove = vanguardCards.find(c => c.id === 'shove')!;
    state.hand = [shove, shove];
    const enemy = state.units[1];
    enemy.pos = { x: 4, y: 1 }; enemy.hp = 50;
    getHero(state).pos = { x: 3, y: 1 };
    const preview = cloneCombat(state);
    playCard(preview, 0, enemy.pos);
    expect(state.relicCharges).toEqual({});
    playCard(state, 0, enemy.pos);
    expect(state).toEqual(preview);
    expect([getHero(state).block, state.hand.length]).toEqual([6, 2]);
    playCard(state, 0, enemy.pos);
    expect([getHero(state).block, state.hand.length]).toEqual([6, 1]);
  });
  it('fires combat-start, summon and turn-end hooks during an actual encounter', () => {
    const state = createCombat(4, { relics: ['clockwork-core', 'mica-sheet', 'night-shell'] });
    const deployIndex = state.hand.findIndex(c => c.id === 'glimmer-turret-card');
    expect(deployIndex).toBeGreaterThanOrEqual(0);
    expect(playCard(state, deployIndex, { x: 2, y: 1 })).toBe(true);
    expect([...state.hand, ...state.discardPile, ...state.drawPile].some(c => c.id === 'glimmer-turret-card')).toBe(false);
    const turret = state.units.find(unit => unit.kind === 'construct')!;
    expect(turret.pos).toEqual({ x: 2, y: 1 });
    expect(getHero(state).block).toBe(3);
    const enemy = state.units[1];
    const hp = enemy.hp;
    endTurn(state);
    expect(enemy.hp).toBe(hp - 4);
    expect(state.log.filter(e => e.kind === 'relic').map(e => e.detail)).toEqual(['clockwork-core', 'mica-sheet', 'night-shell']);
  });
  it('resolves kills by poison as well as direct attacks and rejects nonmatching event filters', () => {
    const state = createCombat(1, { relics: ['hunters-pouch', 'quarry-coin'] });
    state.units[1].hp = 1;
    state.units[1].status = { poison: 1 };
    triggerRelics(state, 'onCollision', { event: { kind: 'collision', detail: 'unit' } });
    expect(state.bonusGold).toBeUndefined();
    endTurn(state);
    expect(state.bonusGold).toBe(4);
  });
});
