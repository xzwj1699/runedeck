import { expect, it } from 'vitest';
import { cardCatalog } from '../../cards/catalog';
import { damage, unitAt } from '../../board';
import { neighbors } from '../../terrain';
import { enemyPool, makeEnemy } from '../enemies/catalog';
import { previewCardPlay } from '../preview';
import { endTurn, playCard } from '../resolver';
import { cloneCombat, createCombat, getHero, refreshOutcome } from '../state';
import { openingFloor } from './openingWard';

const regularBosses = [1,2,3].flatMap(act=>enemyPool(act,'boss'));
it.each(regularBosses)('$id survives opening bursts and can die on turn two, including to piercing mechanics', def => {
  const state = createCombat(5,{enemies:[makeEnemy(def,{x:3,y:1})]});
  const boss = state.units[1], hero=getHero(state);
  const spell = {...cardCatalog.get('strike')!,effects:[{kind:'DAMAGE' as const,amount:99999}]};
  hero.pos = neighbors(boss.pos).find(p=>!unitAt(state,p))!;
  state.hand=[spell];
  const before=cloneCombat(state);
  const p=previewCardPlay(state,0,boss.pos)!;
  expect(state).toEqual(before);
  expect(p.units.find(u=>u.id===boss.id)?.lethal).toBe(false);
  expect(p.events.some(e=>e.detail==='opening-ward')).toBe(true);
  expect(playCard(state,0,boss.pos)).toBe(true);
  expect(state.log.slice(before.log.length)).toEqual(p.events);
  const floor = openingFloor(state,boss);
  expect(boss.hp).toBe(floor);
  expect(boss.phase).toBe(2);
  for (const type of ['direct','physical','mechanic','melt'] as const) {
    expect(damage(state,boss,99999,true,type)).toBe(0);
  }
  state.hand=[spell];state.energy=3;
  const repeated=previewCardPlay(state,0,boss.pos)!;
  expect(repeated.events).toContainEqual({kind:'damage',unitId:boss.id,amount:0});
  endTurn(state);
  expect(state.turn).toBe(2);
  expect(openingFloor(state,boss)).toBe(0);
  expect(damage(state,boss,99999,true,'mechanic')).toBeGreaterThan(0);
  refreshOutcome(state);
  expect(state.outcome).toBe('victory');
});
