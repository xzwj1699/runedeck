import { expect,it } from 'vitest';
import { charmCatalog } from '../charms/catalog';
import { vanguardCards } from '../cards/vanguard';
import { createCombat,getHero } from '../combat/state';
import { makeStarterEnemies } from '../combat/starterEnemies';
import { availableNodes,createRun,enterRoom } from '../run/runState';
import { applyBotAction,nextBotAction } from './bot';
import { mergeCharms,simulateRun } from './runner';

function endangered(){
  const run=createRun(28);
  const door=availableNodes(run)[0];door.type='elite';
  enterRoom(run,door.id);
  const battle=createCombat(28,{enemies:[makeStarterEnemies()[0]],belt:['purify-stone','aegis-stone']});
  battle.freeSteps=0;battle.hand=[];getHero(battle).hp=2;
  run.combat=battle;
  return {run,battle};
}
it('spends an Aegis Stone to survive an announced lethal attack and refuses to consume a stale slot',()=>{
  const {run,battle}=endangered(),hero=getHero(battle);
  const before=JSON.stringify(run);
  const action=nextBotAction(run);
  expect(action).toEqual({kind:'charm',slot:1,charmId:'aegis-stone',pos:hero.pos});
  expect(JSON.stringify(run)).toBe(before);
  expect(applyBotAction(run,{kind:'charm',slot:1,charmId:'purify-stone',pos:hero.pos})).toBe(false);
  expect(JSON.stringify(run)).toBe(before);
  expect(applyBotAction(run,action)).toBe(true);expect(hero.block).toBe(16);
  expect(battle.belt).toEqual(['purify-stone']);
  expect(battle.log.filter(e=>e.kind==='charm').map(e=>e.detail)).toEqual(['aegis-stone']);
  expect(applyBotAction(run,{kind:'end',guarded:false})).toBe(true);
  expect(hero.hp).toBe(2);
});

it('saves energy, healing, purging and overclock stones when they offer no improvement',()=>{
  const {run,battle}=endangered();
  getHero(battle).hp=getHero(battle).maxHp;
  battle.belt=['energy-stone','healing-dew','overclock-stone'];
  expect(nextBotAction(run)).toEqual({kind:'end',guarded:false});
  expect(battle.belt).toHaveLength(3);
});

it('finds a real immediate attack unlocked by energy and uses it for the killing blow',()=>{
  const {run,battle}=endangered(),enemy=battle.units[1],hero=getHero(battle);
  hero.pos={x:2,y:1};hero.hp=hero.maxHp;enemy.hp=4;
  battle.belt=['energy-stone'];battle.energy=0;
  battle.hand=[vanguardCards.find(c=>c.id==='strike')!];
  const charge=nextBotAction(run);
  expect(charge).toEqual({kind:'charm',slot:0,charmId:'energy-stone',pos:hero.pos});
  expect(applyBotAction(run,charge)).toBe(true);
  const lethal=nextBotAction(run);
  expect(lethal.kind).toBe('play');expect(applyBotAction(run,lethal)).toBe(true);
  expect(battle.outcome).toBe('victory');
});

it('attributes elite and boss spending to the particular stones actually acquired by a full expedition',()=>{
  const reports=[simulateRun(2654393344,'vanguard'),simulateRun(3530046779,'elementalist')];
  const counts=Object.entries(mergeCharms(reports));
  expect(reports.every(r=>!r.failure && !r.guardedEnds)).toBe(true);
  expect(counts.some(([,c])=>c.eliteUses)).toBe(true);expect(counts.some(([,c])=>c.bossUses)).toBe(true);
  for(const [id,c] of counts){
    expect([...charmCatalog.keys()]).toContain(id);
    expect(c.used).toBeLessThanOrEqual(c.drops+c.purchases+c.events+c.satchels);
    expect(c.eliteUses+c.bossUses).toBeLessThanOrEqual(c.used);
    expect(c.drops).toBeLessThanOrEqual(c.offered);
  }
});
