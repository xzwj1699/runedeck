import { describe,expect,it } from 'vitest';
import { chooseCombatAction } from '../ai/tactics';
import { runBatch, simulateRun } from '../ai/runner';
import { deckProfile, rewardValue } from '../ai/deckValue';
import { previewCardPlay } from '../combat/preview';
import { freeStep } from '../combat/freeStep';
import { playCard } from '../combat/resolver';
import { createCombat,getHero,type CombatState } from '../combat/state';
import { createRun,enterRoom,forgeElevate,forgeFuse } from '../run/runState';
import { rewardPool } from '../run/shop';
import type { Pos,Unit } from '../types';
import { cardCatalog } from './catalog';
import { chronobladeCards,chronobladeStarterDeck } from './chronoblade';
import type { ResonanceId } from './resonances';
import { copyCard } from './types';

const p=(x:number,y:number):Pos=>({x,y});
const center=p(1,1),near=p(2,1),far=p(3,1);
const card=(id:string)=>copyCard(cardCatalog.get(id)!);

interface Lesson { pair:[string,string]; aim:Pos; enemies:Pos[] }
const combos:Record<ResonanceId,Lesson>={
  'ember-impact':{pair:['pendulum-edge','ember-epoch'],aim:near,enemies:[near,far]},
  'frost-ram':{pair:['pendulum-edge','frost-hand'],aim:near,enemies:[near,far]},
  'blink-blade':{pair:['needle-blink','split-second-cut'],aim:p(2,0),enemies:[far]},
  'aegis-edge':{pair:['swift-parry','split-second-cut'],aim:center,enemies:[near]},
  'hook-execution':{pair:['reverse-thread','split-second-cut'],aim:far,enemies:[far]},
  'venom-flare':{pair:['ember-epoch','verdigris-edge'],aim:far,enemies:[far,p(3,0)]},
  'storm-circuit':{pair:['storm-dial','frost-hand'],aim:far,enemies:[far,p(4,1)]},
  'launch-rig':{pair:['glass-sentinel','wind-hour'],aim:near,enemies:[p(4,2)]},
  overclock:{pair:['glass-sentinel','dial-winder'],aim:near,enemies:[far]},
  flow:{pair:['second-hand','banked-second'],aim:center,enemies:[far]},
  'tidal-push':{pair:['sundial-cut','pendulum-edge'],aim:far,enemies:[far,p(4,1)]},
  'shadow-step':{pair:['mirrored-debt','split-second-cut'],aim:near,enemies:[near]},
  twinned:{pair:['split-second-cut','split-second-cut'],aim:far,enemies:[far]},
  colossus:{pair:['century-guard','rift-lance'],aim:center,enemies:[far]},
};

function foe(pos:Pos,i:number):Unit {
  return {id:'foe'+i,templateId:'practice',kind:'enemy',name:{zh:'练习棋子',en:'Practice piece'},pos,
    hp:200,maxHp:200,block:0};
}

describe('Chronoblade deck and forge',()=>{
  it('opens with ten independent cards and has a distinctive set of 36 legal starter or reward materials',()=>{
    const deck=chronobladeStarterDeck(),available=[...deck,...rewardPool('chronoblade')];
    expect(deck).toHaveLength(10);
    expect(new Set(chronobladeCards.map(c=>c.name.en)).size).toBe(36);
    expect(new Set(chronobladeCards.map(c=>JSON.stringify([c.cost,c.targeting,c.range,c.effects]))).size).toBe(36);
    expect(chronobladeCards.every(c=>available.some(a=>a.id===c.id))).toBe(true);
    expect(new Set(available.map(c=>c.hero))).toEqual(new Set(['chronoblade','neutral']));
    deck[0].effects[0].amount++;
    expect(deck[1].effects[0].amount).toBe(6);
  });
  for(const mythic of [false,true]) describe(mythic?'Mythic':'regular',()=>{
    it.each(Object.entries(combos))('actually resolves %s with two Chronoblade materials', (id,{pair,aim,enemies})=>{
      const run=createRun(818,'chronoblade');
      run.act=2;run.map[0].type='forge';run.deck=pair.map(card);
      expect(run.deck.every(c=>c.hero===run.hero)).toBe(true);
      expect(enterRoom(run,run.map[0].id)).toBe(true);
      expect(forgeFuse(run,0,1,'discount')).toBe(true);
      if(mythic) expect(forgeElevate(run,0)).toBe(true);
      const fused=run.deck[0];
      expect(fused.resonance).toBe(id);
      expect(!!fused.mythic).toBe(mythic);
      const deck=id==='flow' ? [fused,card('second-hand'),card('second-hand')] : [fused];
      const hero:Unit={id:'hero',templateId:run.hero,kind:'hero',name:{zh:'时序影刃',en:'Chronoblade'},hp:60,maxHp:60,block:0,pos:center};
      const state=createCombat(818,{deck,hero,enemies:enemies.map(foe),relics:run.relics});
      if(id==='flow') for(let i=0;i<2;i++) expect(playCard(state,state.hand.findIndex(c=>c.id==='second-hand'),center)).toBe(true);
      const index=state.hand.findIndex(c=>c.resonance===id),forecast=previewCardPlay(state,index,aim)!;
      expect(forecast).toBeDefined();
      const log=state.log.length;
      expect(playCard(state,index,aim)).toBe(true);
      expect(state.log.slice(log)).toEqual(forecast.events);
      expect(forecast.events.filter(e=>e.kind==='resonance' && e.detail===id)).toHaveLength(1);
    });
  });
});

function chooseAndCommit(state:CombatState){
  const action=chooseCombatAction(state);
  if(action.kind==='step') expect(freeStep(state,action.pos)).toBe(true);
  if(action.kind==='play') expect(playCard(state,action.index,action.pos)).toBe(true);
  expect(action.kind).not.toBe('end');
  return action;
}
describe('Chronoblade tactical planning',()=>{
  it('plans a free step into a firing position and strikes from the previous tile as well',()=>{
    const s=createCombat(41,{deck:[card('split-second-cut')],relics:['refracting-hourglass'],enemies:[foe(far,0)]});
    expect(chooseAndCommit(s).kind).toBe('step');
    expect(chooseAndCommit(s).kind).toBe('play');
    expect(s.log).toContainEqual(expect.objectContaining({kind:'afterimage',detail:'strike',from:center,amount:6}));
    expect(s.units[1].hp).toBe(188);
  });
  it('spends Energy on a mark before a visible strike can duplicate damage',()=>{
    const s=createCombat(131,{deck:[card('inscribe-moment'),card('split-second-cut')],enemies:[foe(far,0)]});
    s.freeSteps=0;
    expect(chooseAndCommit(s).kind).toBe('play');
    expect(s.log.find(e=>e.kind==='play')?.detail).toBe('inscribe-moment');
    chooseAndCommit(s);
    expect(s.units[1].hp).toBe(188);
  });
  it('rewinds away from an announced lethal ray when ordinary steps are spent',()=>{
    const s=createCombat(22,{deck:[card('rewind-guard')],enemies:[foe(far,0)]});
    const hero=getHero(s);
    hero.hp=4;s.freeSteps=0;s.afterimages=[p(1,0)];
    s.units[1].intent={kind:'line',direction:'left',range:4,amount:16,name:{zh:'射线',en:'Ray'}};
    expect(chooseAndCommit(s)).toEqual({kind:'play',index:0,pos:p(1,0)});
    expect(s.log.some(e=>e.kind==='afterimage' && e.detail==='rewind')).toBe(true);
  });
  it('rates rewind by the supply of afterimages in the permanent deck',()=>{
    const without=deckProfile([card('split-second-cut')]);
    const withImages=deckProfile([card('inscribe-moment'),card('needle-blink'),card('split-second-cut')]);
    expect(rewardValue(card('sunset-recall'),withImages)).toBeGreaterThan(rewardValue(card('sunset-recall'),without));
  });
  it('finishes the A5 shard-and-Thoughtflow regression without requesting a seventeenth card',()=>{
    const run=simulateRun(1814678620,'chronoblade',undefined,5);
    expect(run).toMatchObject({outcome:'victory',guardedEnds:0});
    expect(run.failure).toBeUndefined();
    expect(run.maxTurnPlays).toBeLessThanOrEqual(16);
  });
  it('distinguishes native afterimages from images supplied by charms in four matched expeditions',()=>{
    const batch=runBatch([3530046779]);
    expect(batch.map(r=>r.hero)).toEqual(['vanguard','elementalist','artificer','chronoblade']);
    expect(new Set(batch.map(r=>r.seed)).size).toBe(1);
    expect(batch.every(r=>!r.failure && !r.guardedEnds)).toBe(true);
    for(const r of batch) {
      const stones=r.charms['afterimage-stone']?.used??0;
      if(r.hero==='chronoblade'){
        expect(r.imagesPlaced).toBeGreaterThan(stones);
        expect(r.imageHits).toBeGreaterThan(0);
      } else {
        expect(r.imagesPlaced).toBe(stones);
        if(!stones) expect(r.imageHits).toBe(0);
      }
      expect(r.rewinds>0).toBe(r.hero==='chronoblade');
    }
  });
});
