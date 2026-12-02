import { describe, expect, it } from 'vitest';
import { vanguardCards } from '../cards/vanguard';
import { playCard, endTurn, executeIntent, validTargets } from '../combat/resolver';
import { createCombat, cloneCombat, drawCards, getHero, HAND_CAP } from '../combat/state';
import { push } from '../grid';

const card = (id: string) => vanguardCards.find(candidate => candidate.id === id)!;

describe('combat lifecycle', () => {
  it('replays a legal action sequence and its entire log bit for bit', () => {
    const replay = () => {
      const state = createCombat(75);
      for (let turn = 0; turn < 8 && state.outcome === 'active'; turn++) {
        for (let i = state.hand.length - 1; i >= 0; i--) {
          const [target] = validTargets(state, i);
          if (target) playCard(state, i, target);
        }
        endTurn(state);
      }
      return state;
    };
    const first = replay();
    expect(first.log.some(e => e.kind === 'play')).toBe(true);
    expect(first.turn).toBeGreaterThan(1);
    expect(JSON.stringify(replay())).toBe(JSON.stringify(first));
  });

  it('reshuffles discard deterministically at exhaustion and respects the hand cap', () => {
    const state = createCombat(91);
    state.discardPile.push(...state.hand, ...state.drawPile);
    state.hand = [];
    state.drawPile = [];
    const copy = cloneCombat(state);
    expect(drawCards(state, 99)).toBe(HAND_CAP);
    expect(drawCards(copy, 99)).toBe(HAND_CAP);
    expect(copy).toEqual(state);
    expect(state.drawPile).toHaveLength(1);
    expect(drawCards(state, 1)).toBe(0);
  });

  it('enforces energy, target rule and hand index without modifying rejected states', () => {
    const state = createCombat(8, { deck: [card('strike')] });
    const hero = getHero(state);
    const enemy = state.units[1];
    enemy.pos = { x: 2, y: 1 };
    const before = cloneCombat(state);
    expect(playCard(state, 1, enemy.pos)).toBe(false);
    expect(playCard(state, 0, hero.pos)).toBe(false);
    expect(state).toEqual(before);
    state.energy = 0;
    expect(playCard(state, 0, enemy.pos)).toBe(false);
    expect(state.hand).toHaveLength(1);
    state.energy = 1;
    expect(playCard(state, 0, enemy.pos)).toBe(true);
    expect(state.energy).toBe(0);
    expect(state.discardPile).toHaveLength(1);
    expect(enemy.hp).toBe(enemy.maxHp - 7);
  });

  it('keeps a telegraphed shot facing the same way when pushed to another row', () => {
    const state = createCombat();
    const hero = getHero(state);
    const raider = state.units[1];
    const brute = state.units[2];
    brute.pos = { x: 2, y: 0 };
    push(state, raider, 'up', 1);
    executeIntent(state, raider);
    expect(hero.hp).toBe(hero.maxHp);
    expect(brute.hp).toBe(brute.maxHp - raider.intent!.amount);
    brute.pos = { x: 2, y: 2 };
    executeIntent(state, raider);
    expect(hero.hp).toBe(hero.maxHp);
    expect(brute.hp).toBe(brute.maxHp - raider.intent!.amount);
  });

  it('keeps block through enemy actions and cycles the hand and energy for the next turn', () => {
    const state = createCombat();
    state.hand = [card('guard')];
    const hero = getHero(state);
    playCard(state, 0, hero.pos);
    endTurn(state);
    expect(hero.hp).toBe(hero.maxHp);
    expect(hero.block).toBe(0);
    expect(state.turn).toBe(2);
    expect(state.energy).toBe(state.maxEnergy);
    expect(state.hand).toHaveLength(5);
  });

  it('finishes a battle on a lethal hit or the hero’s death; terminal states reject plays and turns', () => {
    const win = createCombat();
    const enemy = win.units[1];
    win.units = [getHero(win), enemy];
    enemy.pos = { x: 2, y: 1 };
    enemy.hp = 1;
    win.hand = [card('strike')];
    playCard(win, 0, enemy.pos);
    expect(win.outcome).toBe('victory');
    const lost = createCombat();
    getHero(lost).hp = 1;
    endTurn(lost);
    expect(lost.outcome).toBe('defeat');
    for (const state of [win, lost]) {
      const before = cloneCombat(state);
      endTurn(state);
      expect(validTargets(state, 0)).toEqual([]);
      expect(state).toEqual(before);
    }
  });
});

describe('elemental combat lifecycle', () => {
  it('charges Chill movement surcharge before a dash and rejects it without energy', () => {
    const state = createCombat();
    const hero = getHero(state);
    hero.status = { chill: 1 };
    state.hand = [card('dash')];
    state.energy = 0;
    expect(playCard(state, 0, { x: 0, y: 0 })).toBe(false);
    state.energy = 1;
    expect(playCard(state, 0, { x: 0, y: 0 })).toBe(true);
    expect(hero.pos).toEqual({ x: 0, y: 0 });
    expect(state.energy).toBe(0);
  });

  it('amplifies both damage and block from the tile the hero occupies', () => {
    const state = createCombat();
    const hero = getHero(state);
    state.tiles[5 * hero.pos.y + hero.pos.x] = 'RUNE_AMP';
    const enemy = state.units[1];
    state.hand = [card('riposte')];
    expect(playCard(state, 0, enemy.pos)).toBe(true);
    expect(hero.block).toBe(7);
    expect(enemy.hp).toBe(enemy.maxHp - 8);
  });

  it('lets end-of-turn hazards defeat the hero before an enemy acts', () => {
    const state = createCombat();
    const hero = getHero(state);
    hero.hp = 1;
    state.tiles[5 * hero.pos.y + hero.pos.x] = 'FIRE';
    endTurn(state);
    expect(state.outcome).toBe('defeat');
    expect(state.log.some(event => event.kind === 'intent')).toBe(false);
  });

  it('resolves lethal enemy poison before its telegraphed intent', () => {
    const state = createCombat();
    const enemy = state.units[1];
    state.units = [getHero(state), enemy];
    enemy.hp = 3;
    enemy.status = { poison: 3 };
    endTurn(state);
    expect(state.outcome).toBe('victory');
    expect(state.log.some(event => event.kind === 'intent')).toBe(false);
  });
});
