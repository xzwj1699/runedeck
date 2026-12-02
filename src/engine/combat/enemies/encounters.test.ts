import { expect, it } from 'vitest';
import { tileAt } from '../../elements';
import { inBounds } from '../../grid';
import { PRNG } from '../../prng';
import { createRun, enterRoom } from '../../run/runState';
import { deserializeRun, serializeRun } from '../../run/serialization';
import { createCombat } from '../state';
import { endTurn, playCard, validTargets } from '../resolver';
import { enemyCatalog, enemyPool } from './catalog';
import { createEncounter } from './encounters';

it('deals every registered encounter through reachable chapter pools', () => {
  const seen = new Set<string>();
  for (let act = 1; act <= 3; act++) {
    for (let seed = 1; seed < 90; seed++) {
      for (const rank of ['battle', 'elite', 'boss'] as const) {
        const sample = () => createEncounter(new PRNG(seed), act, 6, rank);
        const encounter = sample();
        expect(sample()).toEqual(encounter);
        expect(encounter.tiles).toHaveLength(15);
        const positions = new Set();
        for (const unit of encounter.enemies) {
          const def = enemyCatalog.get(unit.templateId)!;
          expect(def.act).toBe(act);
          expect(inBounds(unit.pos)).toBe(true);
          expect(tileAt({ ...encounter, units: encounter.enemies, log: [] }, unit.pos)).not.toBe('CHASM');
          positions.add(unit.pos.x + unit.pos.y * 5);
          seen.add(def.id);
        }
        expect(positions.size).toBe(encounter.enemies.length);
      }
    }
    for (const rank of ['normal','elite','boss'] as const) {
      for (const def of enemyPool(act, rank)) expect(seen.has(def.id)).toBe(true);
    }
  }
});

it('enters and restores each stage boss with its own template and live telegraph', () => {
  for (let act = 1; act <= 3; act++) {
    const run = createRun(167);
    run.act = act;
    const entrance = run.map[0];
    entrance.type = 'boss';
    expect(enterRoom(run, entrance.id)).toBe(true);
    const boss = run.combat!.units.find(unit => unit.boss)!;
    expect(enemyPool(act, 'boss').map(b => b.id)).toContain(boss.templateId);
    expect(boss.intent).toBeDefined();
    expect(deserializeRun(serializeRun(run))).toEqual(run);
  }
});

it('scales flanking patrols with the chapter while keeping boss and escort forecasts distinct', () => {
  for (const act of [1,2,3]) {
    const run=createRun(91);
    run.act=act;
    run.map[0].type='boss';
    expect(enterRoom(run,run.map[0].id)).toBe(true);
    const [hero,boss,...escorts]=run.combat!.units.filter(u=>!u.ownerId);
    expect(boss.boss).toBe(true);
    expect(boss.pos.y).toBe(hero.pos.y);
    expect(escorts).toHaveLength(act===1?1:2);
    expect(new Set(escorts.map(u=>u.pos.y)).size).toBe(escorts.length);
    for(const escort of escorts){
      const def=enemyCatalog.get(escort.templateId)!;
      expect(escort.maxHp).toBe(Math.ceil(def.hp*(100+35*(act-1))/100));
      expect(escort.strength??0).toBe((act-1)*2);
      expect(escort.intent).toBeDefined();
    }
  }
});

it('keeps legacy starter encounters playable after an RD1 restore', () => {
  const run = createRun(90);
  enterRoom(run, run.map[0].id);
  run.combat = createCombat(90, { relics: run.relics });
  const saved = deserializeRun(serializeRun(run))!;
  const combat = saved.combat!;
  const index = combat.hand.findIndex((_, i) => validTargets(combat, i).length > 0);
  expect(index).toBeGreaterThanOrEqual(0);
  expect(playCard(combat, index, validTargets(combat, index)[0])).toBe(true);
  endTurn(combat);
  expect(combat.turn).toBe(2);
  expect(combat.units.filter(unit => unit.kind === 'enemy').every(unit => unit.intent)).toBe(true);
});

it('rejects unknown intent or affix identifiers before displaying a shared battle', () => {
  const run = createRun(11);
  enterRoom(run, run.map[0].id);
  const battle = run.combat!;
  const foe = battle.units[1];
  for (const invalid of [{ affix: 'unknown' }, { phase: 8 }, { intent: { ...foe.intent, kind: 'unknown' } }]) {
    const units = [battle.units[0], { ...foe, ...invalid }];
    expect(deserializeRun(JSON.stringify({ ...run, combat: { ...battle, units } }))).toBeUndefined();
  }
});

it('varies the first foe’s elemental footing across seeded first-act encounters', () => {
  const openings = new Set<string>();
  for (let seed = 1; seed <= 200; seed++) {
    const run = createRun(seed, 'elementalist');
    enterRoom(run, run.map[0].id);
    const battle = run.combat!;
    openings.add(tileAt(battle, battle.units[1].pos));
  }
  expect(openings).toEqual(new Set(['SHOCK', 'FROST', 'NORMAL']));
});
