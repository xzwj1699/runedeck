import { describe, expect, it } from 'vitest';
import { terrainRunes } from '../cards/terrainRunes';
import { vanguardCards } from '../cards/vanguard';
import { createGalleryCombat, galleryTiles } from '../combat/gallery';
import { previewCardPlay } from '../combat/preview';
import { playCard, validTargets } from '../combat/resolver';
import { cloneCombat, getHero } from '../combat/state';
import { PRNG } from '../prng';

describe('action preview differential', () => {
  it('reproduces every legal target on 48 seeded multi-element boards without touching live state', () => {
    const reactions = new Set<string>();
    let trajectories = 0;
    let lethal = 0;
    for (let seed = 1; seed <= 48; seed++) {
      const rng = new PRNG(seed);
      const state = createGalleryCombat(seed);
      state.tiles = rng.shuffle([...galleryTiles]);
      state.hand = [...terrainRunes, vanguardCards[2], vanguardCards[3], vanguardCards[8], vanguardCards[10]];
      for (const unit of state.units) {
        unit.hp = 1 + rng.nextInt(unit.maxHp);
        unit.block = rng.nextInt(7);
      }
      const snapshot = JSON.stringify(state);
      for (let index = 0; index < state.hand.length; index++) {
        for (const pos of validTargets(state, index)) {
          const forecast = previewCardPlay(state, index, pos)!;
          const actual = cloneCombat(state);
          expect(playCard(actual, index, pos)).toBe(true);
          const events = actual.log.slice(state.log.length);
          expect(forecast.events).toEqual(events);
          for (const event of events) {
            if (event.kind === 'reaction' && event.detail) reactions.add(event.detail);
            if (event.kind === 'move') trajectories++;
          }
          expect(forecast.energyDelta).toBe(actual.energy - state.energy);
          expect(forecast.blockDelta).toBe(getHero(actual).block - getHero(state).block);
          expect(forecast.goldDelta).toBe((actual.bonusGold ?? 0) - (state.bonusGold ?? 0));
          for (const original of state.units) {
            const after = actual.units.find(unit => unit.id === original.id)!;
            const delta = forecast.units.find(unit => unit.id === original.id);
            expect(delta?.hpDelta ?? 0).toBe(after.hp - original.hp);
            expect(delta?.blockDelta ?? 0).toBe(after.block - original.block);
            expect(delta?.to ?? original.pos).toEqual(after.pos);
            expect(delta?.lethal ?? false).toBe(after.hp === 0);
            expect(delta ? delta.statusAfter : original.status).toEqual(after.status);
            if (delta?.lethal) lethal++;
          }
          const tiles = [...state.tiles];
          for (const changed of forecast.tiles) {
            const tileIndex = changed.pos.x + 5 * changed.pos.y;
            expect(changed.before).toBe(tiles[tileIndex]);
            tiles[tileIndex] = changed.after;
          }
          expect(tiles).toEqual(actual.tiles);
        }
      }
      expect(JSON.stringify(state)).toBe(snapshot);
    }
    expect(reactions.size).toBe(5);
    expect(trajectories).toBeGreaterThan(100);
    expect(lethal).toBeGreaterThan(20);
  });

  it('leaves invalid or unaffordable actions without a forecast', () => {
    const state = createGalleryCombat(4);
    state.hand = [vanguardCards[0]];
    state.energy = 0;
    expect(previewCardPlay(state, 0, state.units[1].pos)).toBeUndefined();
    expect(previewCardPlay(state, 9, { x: -1, y: 2 })).toBeUndefined();
  });
});
