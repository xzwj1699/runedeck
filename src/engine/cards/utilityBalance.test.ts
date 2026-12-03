import { describe, expect, it } from 'vitest';
import { summonConstruct } from '../combat/constructs';
import { freeStep } from '../combat/freeStep';
import { previewCardPlay } from '../combat/preview';
import { executeIntent, playCard, validTargets } from '../combat/resolver';
import { cloneCombat, createCombat, getHero, type CombatState } from '../combat/state';
import { setTerrain, tileAt } from '../elements';
import type { Pos, Unit } from '../types';
import { cardCatalog } from './catalog';

const pos=(x:number,y:number):Pos=>({x,y});
const heroTile=pos(1,1), adjacent=pos(2,1), distant=pos(3,1), outside=pos(4,2);
const card=(id:string)=>cardCatalog.get(id)!;
function foe(id:string,location:Pos):Unit {
  return {id,templateId:id,kind:'enemy',name:{zh:id,en:id},hp:60,maxHp:60,block:0,pos:{...location}};
}
function board(id:string, ...enemies:Unit[]):CombatState {
  const state=createCombat(29,{deck:[card(id)],enemies:enemies.length?enemies:[foe('distant',distant)]});
  state.drawPile=[card('guard'),card('strike'),card('shove')];
  return state;
}

/** Compare the forecast to the committed action, including resource, terrain and unit deltas. */
function cast(state:CombatState,target:Pos,invalid:Pos,cost:number) {
  const before=cloneCombat(state);
  expect(validTargets(state,0)).not.toContainEqual(invalid);
  expect(previewCardPlay(state,0,invalid)).toBeUndefined();
  expect(playCard(state,0,invalid)).toBe(false);
  const preview=previewCardPlay(state,0,target)!;
  expect(preview).toBeDefined();
  expect(state).toEqual(before);
  expect(playCard(state,0,target)).toBe(true);
  expect(state.log.slice(before.log.length)).toEqual(preview.events);
  expect(preview.energyDelta).toBe(cost===0?0:-cost);
  expect(state.energy-before.energy).toBe(preview.energyDelta);
  expect(state.freeSteps-before.freeSteps).toBe(preview.freeStepsDelta);
  expect(getHero(state).block-getHero(before).block).toBe(preview.blockDelta);
  for (const delta of preview.units) {
    const original=before.units.find(u=>u.id===delta.id)!;
    const actual=state.units.find(u=>u.id===delta.id)!;
    expect([original.pos,actual.pos,actual.hp-original.hp,actual.block-original.block,
      (actual.charge??0)-(original.charge??0),actual.status]).toEqual(
      [delta.from,delta.to,delta.hpDelta,delta.blockDelta,delta.chargeDelta??0,delta.statusAfter]);
  }
  for (const delta of preview.tiles) expect([tileAt(before,delta.pos),tileAt(state,delta.pos)]).toEqual([delta.before,delta.after]);
  return preview;
}

describe('retuned Vanguard and Artificer utility',()=>{
  it('Exchange locks the swapped enemy and backstabs from the new position at zero energy',()=>{
    const state=board('exchange',foe('target',distant),foe('outside',outside));
    state.energy=0;
    const forecast=cast(state,distant,outside,0);
    expect([getHero(state).pos,state.units[1].pos,state.units[1].hp,state.units[2].hp]).toEqual([distant,heroTile,55,60]);
    expect(forecast.events).toContainEqual(expect.objectContaining({kind:'backstab',targetId:'target',amount:5}));
  });

  it('Lodestone Lure pulls through a chasm and still awards its protection and draw',()=>{
    const state=board('iron-lure',foe('target',distant),foe('outside',outside));
    setTerrain(state,adjacent,'CHASM');
    const forecast=cast(state,distant,outside,1);
    expect(forecast.events).toContainEqual(expect.objectContaining({kind:'death',unitId:'target'}));
    expect([state.units[1].hp,getHero(state).block,state.hand.length,state.bonusGold]).toEqual([0,5,1,5]);
  });

  it('Prism Baffle intercepts a ray, reflects damage and leaves its caster with five Block',()=>{
    const state=board('prism-baffle'),enemy=state.units[1];
    enemy.intent={name:enemy.name,kind:'line',direction:'left',range:5,amount:8};
    const forecast=cast(state,adjacent,distant,1);
    const shield=state.units.at(-1)!;
    expect(forecast.summons?.[0]).toMatchObject({id:shield.id,pos:adjacent,hp:shield.maxHp});
    executeIntent(state,enemy);
    expect([shield.hp,enemy.hp,getHero(state).hp,getHero(state).block]).toEqual(
      [shield.maxHp-8,58,getHero(state).maxHp,5]);
  });

  it('Retrieval Winch requires line of sight past enemies (clearing allied constructs) and overcharges the pulled device after it leaves the targeted square',()=>{
    const state=board('retrieval-line',foe('off',adjacent));
    const rig=summonConstruct(state,pos(4,1),'turret')!;
    expect(validTargets(state,0)).not.toContainEqual(rig.pos);
    state.units[1].pos=outside;
    const screen=summonConstruct(state,adjacent,'shield-pillar')!;
    expect(validTargets(state,0)).toContainEqual(rig.pos);
    screen.pos=pos(2,0);
    state.energy=0;
    const old={...rig.pos};
    cast(state,old,outside,0);
    expect([rig.pos,rig.charge,screen.charge]).toEqual([adjacent,1,0]);
    expect(state.units.some(u=>u.hp>0 && u.pos.x===old.x && u.pos.y===old.y)).toBe(false);
  });

  it('Retrieval Winch does not overcharge a device lost in transit',()=>{
    const state=board('retrieval-line',foe('off',outside));
    const rig=summonConstruct(state,pos(4,1),'explosive-core')!;
    setTerrain(state,distant,'CHASM');
    cast(state,{...rig.pos},outside,0);
    expect([rig.hp,rig.charge,state.bonusGold]).toEqual([0,0,undefined]);
  });

  it('reorients a diagonal winch pull toward its anchor on the second tile and collides with the hero once',()=>{
    const state=board('retrieval-line'),hero=getHero(state);
    const rig=summonConstruct(state,pos(2,0),'turret')!;
    const forecast=cast(state,{...rig.pos},distant,0);
    expect(rig.pos).toEqual(pos(1,0));
    expect(forecast.events.filter(e=>e.kind==='collision')).toEqual([
      expect.objectContaining({unitId:rig.id,targetId:hero.id,amount:5}),
    ]);
    expect([hero.hp,rig.hp,rig.charge]).toEqual([hero.maxHp-5,rig.maxHp-5,1]);
  });

  it('Service Hatch swaps into fire, grants one usable step after exhaustion and needs no energy',()=>{
    const state=board('service-hatch'),hero=getHero(state);
    expect(freeStep(state,pos(0,1))).toBe(true);
    const rig=summonConstruct(state,heroTile,'turret')!;
    setTerrain(state,heroTile,'FIRE');
    state.energy=0;
    const forecast=cast(state,heroTile,distant,0);
    expect(forecast.freeStepsDelta).toBe(1);
    expect([hero.pos,rig.pos,hero.hp,hero.status?.burn]).toEqual([heroTile,pos(0,1),hero.maxHp-4,1]);
    expect(freeStep(state,pos(1,0))).toBe(true);
    expect([state.energy,state.freeSteps]).toEqual([0,0]);
  });

  it.each([
    ['blueprint-roll',0,2,0],['reed-flute',1,2,6],['scribe',0,1,2],
  ] as const)('%s draws its advertised cards and gives its immediate defense at its energy floor',(id,cost,draws,guard)=>{
    const state=board(id);
    state.energy=cost;
    const forecast=cast(state,heroTile,adjacent,cost);
    expect(forecast.events).toContainEqual({kind:'draw',amount:draws});
    expect(state.hand.map(c=>c.id)).toEqual(['shove','strike'].slice(0,draws));
    expect([getHero(state).block,state.energy]).toEqual([guard,0]);
  });
});

describe('retuned elemental preparation',()=>{
  it('Shale Loom protects the caster and creates a spike which a legal follow-up push can exploit',()=>{
    const state=board('shale-loom',foe('target',adjacent),foe('off',outside));
    state.hand.push(card('shear-wind'));
    cast(state,distant,outside,1);
    expect([tileAt(state,distant),getHero(state).block]).toEqual(['SPIKE',7]);
    expect(playCard(state,0,adjacent)).toBe(true);
    expect([state.units[1].pos,state.units[1].hp]).toEqual([distant,51]);
  });

  it('Loomstone inscribes its own amplifier before resolving the five base Block',()=>{
    const state=board('loomstone');
    const forecast=cast(state,heroTile,adjacent,1);
    expect(forecast.tiles).toEqual([{pos:heroTile,before:'NORMAL',after:'RUNE_AMP'}]);
    expect(getHero(state).block).toBe(8);
  });

  it('Sleet Weft costs one, chills every enemy in the chosen row and draws one card',()=>{
    const state=board('sleet-line',foe('first',pos(2,0)),foe('last',pos(4,0)),foe('off',distant));
    state.energy=1;
    const forecast=cast(state,pos(3,0),adjacent,1);
    expect(forecast.tiles.map(t=>t.pos)).toEqual(Array.from({length:5},(_,x)=>pos(x,0)));
    expect(state.units.slice(1).map(u=>u.status?.chill)).toEqual([1,1,undefined]);
    expect(state.hand.map(c=>c.id)).toEqual(['shove']);
  });

  it('Voltaic Knot paints a five-cell conducting cross and chains its successive shocks through earlier cells',()=>{
    const state=board('voltaic-cross',foe('center',distant),foe('arm',pos(3,0)),foe('off',outside));
    state.energy=1;
    const forecast=cast(state,distant,adjacent,1);
    expect(forecast.tiles).toHaveLength(5);
    expect(forecast.tiles.every(t=>t.after==='SHOCK')).toBe(true);
    expect(state.units.slice(1).map(u=>u.hp)).toEqual([35,45,60]);
  });

  it('zero-cost Ember Script arcs over an occupied tile to melt frost and ignite the enemy',()=>{
    const state=board('ember-script',foe('screen',adjacent),foe('target',distant));
    setTerrain(state,distant,'FROST');
    state.energy=0;
    const forecast=cast(state,distant,adjacent,0);
    expect(forecast.events).toContainEqual(expect.objectContaining({kind:'reaction',detail:'MELT'}));
    expect([state.units[1].hp,state.units[2].hp,state.units[2].status?.burn,tileAt(state,distant)]).toEqual([60,46,1,'FIRE']);
  });

  it('Rime Script clears the enemy’s shield by Superconduct and grants the caster four Block',()=>{
    const state=board('rime-script'),enemy=state.units[1];
    enemy.block=18;
    setTerrain(state,distant,'SHOCK');
    const forecast=cast(state,distant,adjacent,1);
    expect(forecast.events).toContainEqual(expect.objectContaining({kind:'reaction',detail:'SUPERCONDUCT'}));
    expect([getHero(state).block,enemy.block,enemy.status?.chill,enemy.status?.vulnerable]).toEqual([4,0,1,2]);
  });

  it('Spark Script extends an existing network, hits each occupant and draws one card',()=>{
    const state=board('spark-script',foe('first',distant),foe('second',pos(4,1)));
    setTerrain(state,pos(4,1),'SHOCK');
    cast(state,distant,adjacent,1);
    expect([state.units[1].hp,state.units[2].hp]).toEqual([55,55]);
    expect(state.hand.map(c=>c.id)).toEqual(['shove']);
  });

  it('Venom Script poisons the occupant and recovers a usable step even upon spending the final energy',()=>{
    const state=board('venom-script');
    state.energy=1;
    state.freeSteps=0;
    cast(state,distant,adjacent,1);
    expect([state.units[1].status?.poison,state.freeSteps,state.energy]).toEqual([1,1,0]);
    expect(freeStep(state,pos(1,0))).toBe(true);
    expect(state.freeSteps).toBe(0);
  });
});
