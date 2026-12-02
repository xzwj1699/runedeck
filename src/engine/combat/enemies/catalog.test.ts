import { describe, expect, it } from 'vitest';
import { vanguardCards } from '../../cards/vanguard';
import { tileAt } from '../../elements';
import { inBounds } from '../../grid';
import { playCard } from '../resolver';
import { cloneCombat, createCombat, getHero } from '../state';
import { enemies, enemyPool, makeEnemy, prepareEnemyIntent } from './catalog';
import { executeIntent, intentDescription, intentTiles } from './intents';

describe('bestiary', () => {
  it('assigns 10 regular foes, 3 differently affixed elites and two distinct two-phase bosses to each chapter', () => {
    expect(new Set(enemies.map(def => def.id)).size).toBe(enemies.length);
    for (const act of [1,2,3]) {
      expect(enemyPool(act,'normal')).toHaveLength(10);
      const elites = enemyPool(act,'elite');
      expect(elites).toHaveLength(3);
      expect(new Set(elites.map(elite => elite.affix))).toEqual(new Set(['armored','volatile','barbed']));
      expect(enemyPool(act,'boss')).toHaveLength(2);
      expect(enemyPool(act,'boss').every(b => (b.phaseTwo?.length ?? 0) > 1)).toBe(true);
    }
  });

  it.each(enemies)('$id resolves every move in its catalog, in both phases, according to its telegraph', def => {
    expect(def.lore.zh).toMatch(/[\u3400-\u9fff]/);
    expect(def.lore.en).toMatch(/[a-z]/i);
    expect(new Set(def.pattern.map(move => move.name.en)).size).toBeGreaterThan(1);
    for (const [phaseIndex, pattern] of [def.pattern, ...(def.phaseTwo ? [def.phaseTwo] : [])].entries()) {
      for (const [index, expected] of pattern.entries()) {
        const state = createCombat(501, { enemies: [makeEnemy(def, { x: 3, y: 1 })] });
        const hero = getHero(state), enemy = state.units[1];
        hero.pos = { x: 2, y: 1 };
        if (phaseIndex === 1) enemy.phase = 2;
        prepareEnemyIntent(enemy, hero, index + 1);
        expect(enemy.intent).toEqual({ ...expected, direction: 'left' });
        const cells = intentTiles(state, enemy);
        expect(cells.length).toBeGreaterThan(0);
        expect(cells.every(inBounds)).toBe(true);
        expect(intentDescription(state, enemy).zh).toMatch(/[\u3400-\u9fff]/);
        expect(intentDescription(state, enemy).en).toMatch(/[a-z]/i);
        const copy = cloneCombat(state);
        executeIntent(state, enemy);
        executeIntent(copy, copy.units[1]);
        expect(state).toEqual(copy);
        if (['line','push','charge','sweep','area'].includes(expected.kind)) {
          expect(hero.hp).toBe(hero.maxHp - expected.amount);
          if (expected.kind === 'push') expect(hero.pos).toEqual({ x: 1, y: 1 });
        } else if (expected.kind === 'guard') {
          expect(enemy.block).toBe(expected.amount + Number(def.affix === 'armored') * 3);
        } else if (expected.kind === 'buff') {
          expect(enemy.strength).toBe(expected.amount);
        } else if (['mirror','summon','pillar'].includes(expected.kind)) {
          const summoned = state.units.at(-1)!;
          expect(summoned.ownerId).toBe(enemy.id);
          expect(summoned.hp).toBe(expected.amount);
          expect(summoned.pos).toEqual(cells[0]);
        } else if (expected.kind === 'shift') {
          expect(tileAt(state, enemy.pos)).toBe('RUNE_AMP');
        } else {
          for (const pos of cells) expect(tileAt(state, pos)).toBe(expected.tile);
        }
      }
    }
  });

  it.each(enemies.filter(enemy => enemy.rank === 'boss'))('$id switches phases once on the actual first threshold-crossing play', def => {
    const run = () => {
      const enemy = makeEnemy(def, { x: 3, y: 1 });
      enemy.hp = Math.ceil(enemy.maxHp / 2) + 3;
      const state = createCombat(7, { enemies: [enemy], deck: [vanguardCards[0], vanguardCards[0]] });
      const boss = state.units[1];
      // Isolate the HP threshold after the opening wards. Individual boss suites exercise those wards.
      state.turn = 3;
      boss.block = 0;
      state.hand = [vanguardCards[0],vanguardCards[0]];
      getHero(state).pos = { x: boss.pos.x - 1, y: boss.pos.y };
      expect(boss.phase).toBe(1);
      expect(playCard(state, 0, boss.pos)).toBe(true);
      expect(boss.phase).toBe(2);
      expect(def.phaseTwo!.some(intent => intent.name.en === boss.intent!.name.en)).toBe(true);
      expect(playCard(state, 0, boss.pos)).toBe(true);
      expect(state.log.filter(event => event.kind === 'phase')).toHaveLength(1);
      return state;
    };
    expect(run()).toEqual(run());
  });
});
