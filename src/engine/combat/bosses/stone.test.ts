import { describe, expect, it } from 'vitest';
import { cardCatalog } from '../../cards/catalog';
import { damage, inBounds, push } from '../../grid';
import { setTerrain, tileAt } from '../../terrain';
import type { Intent, Pos, Unit } from '../../types';
import { enemyCatalog, makeEnemy } from '../enemies/catalog';
import { executeIntent, intentTiles } from '../enemies/intents';
import { previewCardPlay } from '../preview';
import { endTurn, playCard } from '../resolver';
import { cloneCombat, createCombat, getHero, type CombatState } from '../state';
import { freeStep } from '../freeStep';
import { stoneDirectMultiplier, stoneQuake, stoneQuakeTargets, stoneStart } from './stone';

const pos = (x:number,y:number):Pos => ({x,y});
const warden = (at = pos(3,1)) => makeEnemy(enemyCatalog.get('monolith-warden')!,at);
const card = (id:string) => cardCatalog.get(id)!;
function pillar(ownerId: string, at: Pos, hp = 10): Unit {
  return { id:'fixture-pillar', templateId:'rock-pillar', ownerId, kind:'enemy', name:{zh:'共振石柱',en:'Resonant Pillar'},
    hp,maxHp:hp,block:0,pos:at };
}
function stance(foe: Unit,kind:Intent['kind'],amount = 7):void {
  foe.intent={kind,direction:'left',amount,range:3,name:{zh:'试炼',en:'Trial'}};
}
function cast(state:CombatState, id:string, at:Pos) {
  state.hand=[card(id)];
  const before=cloneCombat(state);
  const preview=previewCardPlay(state,0,at)!;
  expect(preview).toBeDefined();
  expect(state).toEqual(before);
  expect(playCard(state,0,at)).toBe(true);
  expect(state.log.slice(before.log.length)).toEqual(preview.events);
  for (const delta of preview.units) {
    const a=before.units.find(u=>u.id===delta.id)!;
    const b=state.units.find(u=>u.id===delta.id)!;
    expect([b.hp-a.hp,b.block-a.block,b.pos,b.status]).toEqual([delta.hpDelta,delta.blockDelta,delta.to,delta.statusAfter]);
  }
  return preview;
}

describe('Monolith Warden and resonant pillars',()=>{
  it('fields a movable pillar on the approach at turn one and its summon intent replenishes at most two',()=>{
    const state=createCombat(13,{enemies:[warden()],deck:[]});
    const boss=state.units[1];
    const rocks=()=>state.units.filter(u=>u.templateId==='rock-pillar' && u.hp>0);
    expect(rocks()).toMatchObject([{name:{zh:'共振石柱'},ownerId:boss.id,pos:pos(2,1)}]);
    stoneStart(state,boss);
    stance(boss,'pillar',10);
    executeIntent(state,boss);
    executeIntent(state,boss);
    expect(rocks()).toHaveLength(2);
    expect(rocks().every(rock=>rock.ownerId===boss.id && rock.maxHp===10)).toBe(true);
    rocks()[0].hp=0;
    executeIntent(state,boss);
    expect(rocks()).toHaveLength(2);
    expect(new Set(state.units.map(u=>u.id)).size).toBe(state.units.length);
  });

  it('reduces only direct hits by 40%, including direct piercing, before subtracting Block',()=>{
    const state=createCombat(2,{enemies:[warden()]});
    const boss=state.units[1],rock=state.units[2];
    state.turn=2;
    boss.block=2;
    expect(damage(state,boss,10,false,'direct')).toBe(4);
    boss.block=8;
    expect(damage(state,boss,10,true,'direct')).toBe(6);
    expect(boss.block).toBe(8);
    boss.block=0;
    for (const kind of ['fire','frost','melt','physical','mechanic'] as const) expect(damage(state,boss,10,false,kind)).toBe(10);
    expect(stoneDirectMultiplier(state,rock)).toBe(1);
  });

  it('pushing the owned pillar into its boss breaks the shell, deals exactly 14 and cancels the heavy intent through a phase change',()=>{
    const state=createCombat(7,{enemies:[warden()],deck:[]});
    const boss=state.units[1],rock=state.units[2];
    state.turn=2;
    boss.hp=Math.floor(boss.maxHp/2)+4;
    stance(boss,'area',20);
    const forecast=cast(state,'shove',rock.pos);
    expect(forecast.events.filter(e=>e.unitId===boss.id && e.kind==='damage').map(e=>e.amount)).toEqual([5,14]);
    expect(forecast.events.filter(e=>e.kind==='boss').map(e=>e.detail)).toEqual(['shell-break','intent-interrupted']);
    expect(boss).toMatchObject({phase:2,stoneOpenUntil:3,interruptedTurn:2,status:{vulnerable:2}});
    expect(boss.intent).toBeUndefined();
    expect(intentTiles(state,boss)).toEqual([]);
    const hero=getHero(state),hp=hero.hp;
    endTurn(state);
    expect([hero.hp,state.turn,stoneDirectMultiplier(state,boss)]).toEqual([hp,3,1]);
    expect(boss.intent).toBeDefined();
    endTurn(state);
    expect(state.turn).toBe(4);
    expect(stoneDirectMultiplier(state,boss)).toBe(.6);
  });

  it('pushing the boss into a fragile pillar still cracks the shell when impact destroys that pillar',()=>{
    const b=warden(),state=createCombat(19,{enemies:[b,pillar(b.id,pos(4,1),1)],deck:[]});
    const boss=state.units[1],rock=state.units[2];
    expect(freeStep(state,pos(2,1))).toBe(true);
    stance(boss,'pillar');
    const forecast=cast(state,'shove',boss.pos);
    expect(forecast.events.filter(e=>e.kind==='damage' && e.unitId===boss.id).map(e=>e.amount)).toEqual([2,5,14]);
    expect([rock.hp,boss.status?.vulnerable,boss.intent?.kind,boss.interruptedTurn]).toEqual([0,2,'pillar',undefined]);
    expect(forecast.events.filter(e=>e.detail==='shell-break')).toHaveLength(1);
  });

  it('allows a real pull to drive a backed-up resonant pillar into its owner',()=>{
    const b=warden(pos(2,1)),state=createCombat(12,{enemies:[b,pillar(b.id,pos(3,1))],deck:[]});
    // The two-tile lure can reach the pillar even though its owner blocks a straight projectile.
    const rock=state.units[2];
    const preview=cast(state,'iron-lure',rock.pos);
    expect(preview.events).toContainEqual(expect.objectContaining({kind:'boss',detail:'shell-break',targetId:rock.id}));
    expect(state.units[1].stoneOpenUntil).toBe(2);
  });

  it('rejects wall impacts, unowned pillars and enemy-turn contact',()=>{
    const b=warden(),other=makeEnemy(enemyCatalog.get('arch-mason')!,pos(4,0),'other-owner');
    const state=createCombat(23,{enemies:[b,pillar(other.id,pos(2,1)),other],deck:[]});
    const boss=state.units[1];
    cast(state,'shove',pos(2,1));
    expect(boss.stoneOpenUntil).toBeUndefined();
    const owned=state.units.find(u=>u.ownerId===boss.id)!;
    const open=createCombat(24,{enemies:[warden()],deck:[]});
    push(open,open.units[2],'right',1);
    expect(open.log.some(e=>e.detail==='shell-break')).toBe(false);
    expect(owned.hp).toBeGreaterThan(0);
    const edge=createCombat(20,{enemies:[warden(pos(4,1))],deck:[]});
    edge.units[2].pos=pos(3,0);
    getHero(edge).pos=pos(3,1);
    cast(edge,'shove',edge.units[1].pos);
    expect(edge.log.some(e=>e.kind==='collision' && e.detail==='wall')).toBe(true);
    expect(edge.log.some(e=>e.detail==='shell-break')).toBe(false);
  });
});

describe('Warden phase-two quake',()=>{
  it('rebuilds one movable pillar when the quake destroys the last one, keeping phase two breakable',()=>{
    const state=createCombat(23,{enemies:[warden()],deck:[]});
    const boss=state.units[1],first=state.units[2];
    boss.phase=2; stance(boss,'area',18);
    executeIntent(state,boss);
    const remaining=state.units.filter(u=>u.hp>0 && u.templateId==='rock-pillar' && u.ownerId===boss.id);
    expect(first.hp).toBe(0);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).not.toBe(first.id);
    expect(cast(state,'shove',remaining[0].pos).events).toContainEqual(expect.objectContaining({kind:'boss',detail:'shell-break'}));
  });

  it('telegraphs only solid edge fractures, and applies real spike and chasm entries to units standing there',()=>{
    const state=createCombat(30,{enemies:[warden()],deck:[]});
    const boss=state.units[1],rock=state.units[2],hero=getHero(state);
    stance(boss,'area',0);
    expect(stoneQuakeTargets(state,boss)).toEqual([]);
    boss.phase=2;
    const first=stoneQuakeTargets(state,boss);
    expect(first.map(mark=>mark.tile)).toEqual(['SPIKE','CHASM']);
    expect(first.every(({pos:p})=>inBounds(p) && (p.x===0 || p.x===4 || p.y===0 || p.y===2))).toBe(true);
    rock.pos={...first[0].pos}; hero.pos={...first[1].pos};
    hero.block=19;
    const before=cloneCombat(state);
    executeIntent(state,boss);
    expect(first.map(mark=>tileAt(state,mark.pos))).toEqual(['SPIKE','CHASM']);
    expect([rock.hp,hero.hp,hero.block]).toEqual([rock.maxHp-5,hero.maxHp-20,19]);
    expect(hero.pos).not.toEqual(first[1].pos);
    const replay=cloneCombat(before);
    executeIntent(replay,replay.units[1]);
    expect(replay).toEqual(state);
    for (const [i,detail] of ['quake-spike','quake-chasm'].entries()) {
      expect(state.log).toContainEqual(expect.objectContaining({kind:'boss',detail,to:first[i].pos}));
    }
  });

  it('uses the next edge cell for an existing matching hazard and suppresses fractures on other intents or an interruption',()=>{
    const state=createCombat(9,{enemies:[warden()]});
    const boss=state.units[1];
    boss.phase=2; stance(boss,'area');
    const first=stoneQuakeTargets(state,boss);
    for (const mark of first) setTerrain(state,mark.pos,mark.tile);
    const next=stoneQuakeTargets(state,boss);
    expect(next).toHaveLength(2);
    expect(next).not.toEqual(first);
    stance(boss,'charge');
    expect(stoneQuakeTargets(state,boss)).toEqual([]);
    stance(boss,'area'); boss.interruptedTurn=state.turn;
    const snapshot=cloneCombat(state);
    stoneQuake(state,boss);
    expect(state).toEqual(snapshot);
  });
});
