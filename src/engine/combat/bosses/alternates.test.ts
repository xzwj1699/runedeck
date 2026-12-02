import { describe, expect, it } from 'vitest';
import { cardCatalog } from '../../cards/catalog';
import { fuseCards, imprintCard } from '../../cards/fusion';
import { paintTile, setTerrain, tileAt } from '../../elements';
import { createRun, enterRoom } from '../../run/runState';
import { deserializeRun, importRun, shareRun } from '../../run/serialization';
import type { Pos, Unit } from '../../types';
import { summonConstruct } from '../constructs';
import { enemyCatalog, makeEnemy } from '../enemies/catalog';
import { executeIntent } from '../enemies/intents';
import { freeStep, freeStepTargets, previewFreeStep } from '../freeStep';
import { previewCardPlay } from '../preview';
import { endTurn, playCard, validTargets } from '../resolver';
import { cloneCombat, createCombat, getHero, type CombatState } from '../state';
import { loomNetwork } from './loom';

const pos=(x:number,y:number):Pos=>({x,y});
const card=(id:string)=>cardCatalog.get(id)!;
function fight(id:string,at=pos(3,1),phase=1,...escorts:Unit[]) {
  const boss=makeEnemy(enemyCatalog.get(id)!,at);
  if (phase===2) { boss.phase=2;boss.hp=Math.floor(boss.maxHp/2); }
  return createCombat(52,{enemies:[boss,...escorts],deck:[]});
}
function cast(s:CombatState,target:Pos) {
  const before=cloneCombat(s),p=previewCardPlay(s,0,target);
  expect(p).toBeDefined();
  expect(s).toEqual(before);
  expect(playCard(s,0,target)).toBe(true);
  expect(s.log.slice(before.log.length)).toEqual(p!.events);
  for(const d of p!.units) {
    const a=before.units.find(u=>u.id===d.id)!,b=s.units.find(u=>u.id===d.id)!;
    expect([b.hp-a.hp,b.block-a.block,b.pos,b.status]).toEqual([d.hpDelta,d.blockDelta,d.to,d.statusAfter]);
  }
  return p!;
}

describe('Chain Warden',()=>{
  it('locks voluntary crossing by free steps, blink cards and unrelated swaps, without spending their resources',()=>{
    const s=fight('chain-warden'),hero=getHero(s),boss=s.units[1];
    expect(boss.lockedRow).toBe(hero.pos.y);
    expect(freeStepTargets(s)).toEqual([pos(0,1),pos(2,1)]);
    const before=cloneCombat(s);
    expect(freeStep(s,pos(1,0))).toBe(false);
    expect(previewFreeStep(s,pos(1,0))).toBeUndefined();
    expect(s).toEqual(before);
    s.hand=[card('dash')];
    expect(validTargets(s,0)).toEqual([pos(4,1)]);
    expect(playCard(s,0,pos(0,0))).toBe(false);
    const device=summonConstruct(s,pos(1,0),'turret')!;
    s.hand=[card('service-hatch')];
    expect(previewCardPlay(s,0,device.pos)).toBeUndefined();
    expect(playCard(s,0,device.pos)).toBe(false);
    expect(s.freeSteps).toBe(1);
  });

  it('adapts a fused blink to the permitted row from a self-targeted base',()=>{
    const s=fight('chain-warden');
    s.hand=[fuseCards(card('guard'),card('dash'))];
    cast(s,getHero(s).pos);
    expect(getHero(s).pos).toEqual(pos(4,1));
    expect(s.units[1].lockedRow).toBe(1);
  });

  it('reels the hero onto the indicated spike after its ray hits and releases the row on the subsequent guard turn',()=>{
    const s=fight('chain-warden'),hero=getHero(s);
    expect(tileAt(s,pos(2,1))).toBe('SPIKE');
    expect(s.log).toContainEqual(expect.objectContaining({detail:'chain-trap',to:pos(2,1)}));
    endTurn(s);
    expect([hero.pos,hero.hp,s.turn,s.units[1].lockedRow]).toEqual([pos(2,1),hero.maxHp-13,2,undefined]);
    expect(freeStepTargets(s)).toContainEqual(pos(2,0));
  });

  it('pulls two tiles through fire in phase two and allows a shield to intercept the hook',()=>{
    const s=fight('chain-warden',pos(4,1),2),boss=s.units[1],hero=getHero(s);
    expect(tileAt(s,pos(2,1))).toBe('FIRE');
    executeIntent(s,boss);
    expect([hero.pos,hero.hp,hero.status?.burn]).toEqual([pos(3,1),hero.maxHp-16,1]);
    const screened=fight('chain-warden',pos(4,1));
    const shield=summonConstruct(screened,pos(2,1),'shield-pillar')!;
    executeIntent(screened,screened.units[1]);
    expect([getHero(screened).pos,getHero(screened).hp,shield.pos]).toEqual([pos(1,1),getHero(screened).maxHp,pos(3,1)]);
  });

  it('a real reverse pull clears Block and stuns the Warden even when hazards cross the phase threshold',()=>{
    const s=fight('chain-warden'),boss=s.units[1];
    boss.block=19; boss.hp=Math.floor(boss.maxHp/2)+1;
    s.hand=[card('iron-lure')];
    const p=cast(s,boss.pos);
    expect(p.events.filter(e=>e.detail==='anchor-break')).toHaveLength(1);
    expect([boss.block,boss.lockedRow,boss.phase,boss.interruptedTurn,boss.status?.vulnerable,boss.intent]).toEqual([0,undefined,2,1,2,undefined]);
    const hp=getHero(s).hp;
    endTurn(s);
    expect(getHero(s).hp).toBe(hp);
    expect(boss.intent).toBeDefined();
  });

  it('permits a cross-row swap with the anchor owner, or a direct shove that actually moves him',()=>{
    const s=fight('chain-warden',pos(2,0)),boss=s.units[1];
    s.hand=[card('exchange')];
    expect(validTargets(s,0)).toContainEqual(boss.pos);
    cast(s,boss.pos);
    expect([getHero(s).pos,boss.pos,boss.lockedRow]).toEqual([pos(2,0),pos(1,1),undefined]);
    expect(freeStep(s,pos(2,1))).toBe(true);
    const shove=fight('chain-warden',pos(2,1));
    shove.hand=[card('shove')];
    expect(cast(shove,shove.units[1].pos).events.some(e=>e.detail==='anchor-break')).toBe(true);
  });

  it('does not award an anchor break for a wall impact or displacement by another enemy',()=>{
    const wall=fight('chain-warden',pos(4,1));
    getHero(wall).pos=pos(3,1);
    wall.hand=[card('shove')];
    const events=cast(wall,wall.units[1].pos).events;
    expect(events.some(e=>e.kind==='collision')).toBe(true);
    expect(wall.units[1].lockedRow).toBe(1);
    const escort=makeEnemy(enemyCatalog.get('raider')!,pos(3,0));
    const s=fight('chain-warden',pos(3,1),1,escort);
    s.units[2].intent={kind:'push',direction:'down',range:3,amount:3,name:escort.name};
    executeIntent(s,s.units[2]);
    expect([s.units[1].pos,s.units[1].lockedRow]).toEqual([pos(3,2),1]);
    expect(s.log.some(e=>e.detail==='anchor-break')).toBe(false);
  });
});

describe('Voltaic Loom',()=>{
  it('announces a reachable junction and initially covers all fifteen cells of the grid in copper',()=>{
    for (const phase of [1,2]) {
      const s=fight('voltaic-loom',pos(3,1),phase),boss=s.units[1],key=boss.circuitNode!;
      expect(loomNetwork(s,boss)).toHaveLength(15);
      expect(s.tiles.every(tile=>tile==='SHOCK')).toBe(true);
      expect(s.log).toContainEqual(expect.objectContaining({detail:'loom-node',to:key}));
      s.hand=[card('rime-script')];
      expect(validTargets(s,0)).toContainEqual(key);
      expect(tileAt(s,key)).toBe('SHOCK');
      const copy=cloneCombat(s);
      expect(copy.units[1].circuitNode).not.toBe(key);
      expect(copy.units[1].circuitNode).toEqual(key);
    }
  });

  it('telegraphs a full charging turn before striking every connected occupant once, exempting the loom and dry cells',()=>{
    const s=fight('voltaic-loom'),boss=s.units[1],hero=getHero(s);
    const device=summonConstruct(s,pos(0,1),'shield-pillar')!;
    endTurn(s);
    expect(boss.charge).toBe(1);
    expect(s.log.some(e=>e.detail==='loom-discharge')).toBe(false);
    s.hand=[card('waystone')];
    cast(s,pos(1,0));
    expect(previewFreeStep(s,pos(1,0))).toMatchObject({threatsBefore:[boss.id],threatsAfter:[]});
    freeStep(s,pos(1,0));
    const hp=hero.hp,enemyHp=boss.hp,deviceHp=device.hp;
    endTurn(s);
    expect([hero.hp,boss.hp,device.hp,boss.charge]).toEqual([hp,enemyHp,Math.max(0,deviceHp-14),0]);
    const burst=s.log.findIndex(e=>e.detail==='loom-discharge');
    expect(burst).toBeGreaterThan(-1);
    expect(s.log.slice(burst).filter(e=>e.kind==='damage' && e.unitId===device.id)).toHaveLength(1);
    expect(tileAt(s,pos(1,0))).toBe('RUNE_AMP');
  });

  it.each([['rime-script','FROST'],['ember-script','FIRE']] as const)('%s cuts the marked junction once, including when an Echo repeats the paint', (id,tile)=>{
    const s=fight('voltaic-loom'),boss=s.units[1];
    endTurn(s);
    const key={...boss.circuitNode!};
    boss.block=80;boss.hp=Math.floor(boss.maxHp/2)+2;
    s.hand=[imprintCard(card(id),'ECHO')];
    const p=cast(s,key);
    const interrupts=p.events.filter(e=>e.detail==='loom-overload');
    expect(interrupts).toEqual([expect.objectContaining({to:key,amount:18})]);
    expect([boss.phase,boss.charge,boss.circuitNode,boss.interruptedTurn,boss.intent,tileAt(s,key)])
      .toEqual([2,0,undefined,2,undefined,tile]);
    endTurn(s);
    expect(s.log.some(e=>e.detail==='loom-discharge')).toBe(false);
    expect(boss.circuitNode).toBeDefined();
  });

  it('fire or frost on a different tile and enemy painting on the real node cannot trigger backlash',()=>{
    const s=fight('voltaic-loom'),boss=s.units[1],key={...boss.circuitNode!};
    paintTile(s,key,'FROST');
    expect(boss.circuitNode).toEqual(key);
    s.hand=[card('rime-script')];
    cast(s,pos(0,0));
    expect(boss.circuitNode).toEqual(key);
    s.hand=[card('venom-script')];
    cast(s,key);
    expect(boss.circuitNode).toEqual(key);
    expect(s.log.some(e=>e.detail==='loom-overload')).toBe(false);
  });

  it('deals exactly 24 piercing backlash in phase two even through a shield, then lays a fresh junction',()=>{
    const s=fight('voltaic-loom',pos(3,1),2),boss=s.units[1];
    s.turn=2;
    boss.block=30;
    const hp=boss.hp;
    s.hand=[card('rime-script')];
    cast(s,boss.circuitNode!);
    expect(boss.hp).toBe(hp-24);
    endTurn(s);
    expect(boss.circuitNode).toBeDefined();
  });

  it('stops conduction across a cut intermediate tile even when an isolated conductor remains charged',()=>{
    const s=fight('voltaic-loom'),boss=s.units[1];
    for(let y=0;y<3;y++) setTerrain(s,pos(2,y),'NORMAL');
    expect(loomNetwork(s,boss)).not.toContainEqual(pos(0,1));
    expect(loomNetwork(s,boss)).toContainEqual(pos(4,1));
  });
});

it('restores a locked row or a charged junction through RD1 and rejects invalid spatial fields',()=>{
  for (const id of ['chain-warden','voltaic-loom']) {
    const run=createRun(5);
    run.map[0].type='battle'; enterRoom(run,run.map[0].id);
    run.combat=fight(id);
    if (id==='voltaic-loom') endTurn(run.combat);
    const loaded=importRun(shareRun(run))!;
    expect(loaded).toEqual(run);
    endTurn(loaded.combat!); endTurn(run.combat);
    expect(loaded.combat).toEqual(run.combat);
    const actor=run.combat.units[1];
    if (id==='chain-warden') actor.lockedRow=3;
    else actor.circuitNode=pos(5,0);
    expect(deserializeRun(JSON.stringify(run))).toBeUndefined();
  }
});
