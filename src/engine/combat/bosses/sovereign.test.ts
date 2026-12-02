import { describe, expect, it } from 'vitest';
import { damage } from '../../board';
import { cardCatalog } from '../../cards/catalog';
import { setTerrain, tileAt, turnStartTerrain } from '../../elements';
import { moveUnit, push } from '../../grid';
import { availableNodes, createRun, enterRoom } from '../../run/runState';
import { deserializeRun, importRun, serializeRun, shareRun } from '../../run/serialization';
import type { DamageType } from '../../types';
import { makeEnemy } from '../enemies/catalog';
import { riftSovereign } from '../enemies/riftBosses';
import { freeStep, previewFreeStep } from '../freeStep';
import { previewCardPlay } from '../preview';
import { endTurn, playCard } from '../resolver';
import { cloneCombat, createCombat, getHero, refreshOutcome } from '../state';
import { remainingRiftDamage } from './riftLaw';
import { sovereignEnd, sovereignForecast } from './sovereign';

const card=(id:string)=>cardCatalog.get(id)!;
const setup=(hp=330)=>createCombat(110,{enemies:[{...makeEnemy(riftSovereign,{x:3,y:1}),hp,maxHp:hp}],deck:[card('guard')]});

describe('Rift Sovereign',()=>{
  it('keeps two opening HP floors across all damage types, bypassed Block, DoT and chasm displacement',()=>{
    const s=setup(),boss=s.units[1],hero=getHero(s);
    hero.hp=hero.maxHp=500;
    const types:DamageType[]=['physical','direct','fire','frost','melt','mechanic'];
    for(const [turn,floor] of [[1,220],[2,110],[3,0]]) {
      expect(s.turn).toBe(turn);
      for(const type of types) damage(s,boss,100000,true,type);
      boss.status={poison:1000,burn:1000};
      turnStartTerrain(s,boss);
      if(boss.hp && boss.pos.x<4) {
        setTerrain(s,{x:boss.pos.x+1,y:boss.pos.y},'CHASM');
        push(s,boss,'right',1);
      }
      refreshOutcome(s);
      expect([boss.hp,s.outcome]).toEqual([floor,floor?'active':'victory']);
      if(floor) {
        expect(remainingRiftDamage(s,boss)).toBe(0);
        endTurn(s);
      }
    }
    expect(s.log.filter(e=>e.kind==='death' && e.unitId===boss.id)).toHaveLength(1);
  });
  it('uses the phase budget cumulatively even after both floors expire',()=>{
    const s=setup(),boss=s.units[1];s.turn=5;
    for (const n of [35,50,80,1000]) damage(s,boss,n,true);
    expect(boss.maxHp-boss.hp).toBe(116);
    expect(sovereignForecast(s,boss).remaining).toBe(0);
    s.turn++;
    boss.phase=2;
    expect(sovereignForecast(s,boss).cap).toBe(132);
    damage(s,boss,200,true);
    expect(boss.riftWounds).toBe(132);
  });
  it('limits even an oversized lethal card in preview and keeps the locked state across reload',()=>{
    const s=setup(30),boss=s.units[1],hero=getHero(s);
    s.hand=[{...card('strike'),effects:[{kind:'DAMAGE',amount:3000}]}];
    hero.pos={x:2,y:1};
    const before=cloneCombat(s),forecast=previewCardPlay(s,0,boss.pos)!;
    expect(s).toEqual(before);
    expect(forecast.units.find(u=>u.id===boss.id)).toMatchObject({hpDelta:-10,lethal:false});
    const n=s.log.length;playCard(s,0,boss.pos);
    expect(s.log.slice(n)).toEqual(forecast.events);
    const run=createRun(42);enterRoom(run,availableNodes(run)[0].id);run.combat=s;
    const restored=importRun(shareRun(run))!.combat!;
    expect(restored).toEqual(s);
    expect(damage(restored,restored.units[1],999,true,'mechanic')).toBe(0);
    expect(deserializeRun(serializeRun(run).replace('"riftWounds":10','"riftWounds":-1'))).toBeUndefined();
  });
  it('rotates every live piece simultaneously while preserving unique squares and rewriting the announced strip',()=>{
    const s=setup(),boss=s.units[1],hero=getHero(s);
    s.units.push({...makeEnemy(riftSovereign,{x:4,y:2},'screen'),templateId:'practice',boss:false});
    const forecast=sovereignForecast(s,boss);
    expect(forecast.direction).toBe('right');
    sovereignEnd(s,boss);
    expect([hero.pos,boss.pos,s.units[2].pos]).toEqual([{x:2,y:1},{x:4,y:1},{x:0,y:2}]);
    expect(new Set(s.units.map(u=>u.pos.x+','+u.pos.y)).size).toBe(s.units.length);
    expect(forecast.strip.every(p=>tileAt(s,p)==='FROST')).toBe(true);
    expect(s.log.filter(e=>e.kind==='move' && e.detail==='rift-shift')).toHaveLength(3);
  });
  it('lets an actual step claim the anchor, break the shield, and cancel the pending displacement and rewrite',()=>{
    const s=setup(),boss=s.units[1],dest=boss.riftAnchor!;
    const before=cloneCombat(s),forecast=previewFreeStep(s,dest)!;
    expect(s).toEqual(before);
    expect(freeStep(s,dest)).toBe(true);
    expect(forecast.events.some(e=>e.detail==='rift-lock')).toBe(true);
    expect([boss.block,boss.maxHp-boss.hp]).toEqual([0,14]);
    const hp=boss.hp,board=s.tiles.slice(),position={...getHero(s).pos};
    sovereignEnd(s,boss);
    expect([boss.hp,s.tiles,getHero(s).pos]).toEqual([hp,board,position]);
    expect(s.log.filter(e=>e.detail==='rift-lock')).toHaveLength(1);
    expect(sovereignForecast(s,boss).claimed).toBe(true);
  });
  it('releases the astrolabe for one announced shift after a successful lock, then reopens the anchor',()=>{
    const s=setup(),boss=s.units[1];
    expect(freeStep(s,boss.riftAnchor!)).toBe(true);
    endTurn(s);
    expect(s.turn).toBe(2);
    expect(sovereignForecast(s,boss).anchor).toBeUndefined();
    const slice=s.log.length;
    endTurn(s);
    expect(s.log.slice(slice).some(e=>e.detail==='rift-shift')).toBe(true);
    expect(boss.riftAnchor).toBeDefined();
  });
  it('absorbs Block before consuming the damage budget and still registers a lawful phase transition',()=>{
    const s=setup(),boss=s.units[1];
    damage(s,boss,10);expect(boss.riftWounds).toBe(0);
    s.turn=2;boss.hp=170;
    const before=boss.block;
    damage(s,boss,before+6);refreshOutcome(s);
    expect([boss.hp,boss.phase,boss.block]).toEqual([164,2,22]);
    expect(s.log.some(e=>e.detail==='rift-phase')).toBe(true);
    const anchor=sovereignForecast(s,boss).anchor!;
    expect(moveUnit(s,getHero(s),anchor)).toBe(true);
    expect(boss.block).toBe(0);
  });
});
