import { describe, expect, it } from 'vitest';
import { cardCatalog } from '../cards/catalog';
import { fuseCards } from '../cards/fusion';
import { previewCardPlay } from '../combat/preview';
import { freeStep } from '../combat/freeStep';
import { endTurn, playCard } from '../combat/resolver';
import { createCombat, getHero } from '../combat/state';
import { summonConstruct } from '../combat/constructs';
import { setTerrain } from '../elements';
import { createRun } from '../run/runState';
import type { Card } from '../cards/types';
import type { Unit } from '../types';
import { applyBotAction, nextBotAction } from './bot';
import { deckProfile, rewardValue } from './deckValue';
import { chooseCombatAction } from './tactics';
import { simulateRun } from './runner';

const card = (id: string) => cardCatalog.get(id)!;
function enemy(x: number,y: number,hp=40): Unit {
  return {id:'enemy',templateId:'unknown',kind:'enemy',name:{zh:'石像',en:'Statue'},pos:{x,y},hp,maxHp:hp,block:0};
}
function forge(deck: Card[],act: number) {
  const run=createRun(35);
  run.phase='forge';run.act=act;run.deck=deck;run.forgeUsed={fusion:false,imprint:false};
  return run;
}

describe('tactical positioning',()=>{
  it('steps to the rear when an already-legal frontal attack will miss a one-hit kill',()=>{
    const state=createCombat(21,{deck:[card('riposte')],enemies:[enemy(1,1,6)]});
    const hero=getHero(state),foe=state.units[1];
    hero.pos={x:1,y:0};
    expect(previewCardPlay(state,0,foe.pos)!.units.find(u=>u.id===foe.id)?.lethal).toBe(false);
    expect(chooseCombatAction(state,0,'fallback').kind).toBe('play');
    const plan=chooseCombatAction(state);
    expect(plan).toEqual({kind:'step',pos:{x:2,y:0}});
    if(plan.kind!=='step') throw new Error('Expected a flank');
    freeStep(state,plan.pos);
    const attack=chooseCombatAction(state);
    expect(attack.kind).toBe('play');
    if(attack.kind!=='play') throw new Error('Expected a hit');
    playCard(state,attack.index,attack.pos);
    expect(state.outcome).toBe('victory');
    expect(state.log.some(e=>e.kind==='backstab')).toBe(true);
  });

  it('moves onto the clear row for an otherwise unusable lethal shot',()=>{
    const state=createCombat(19,{deck:[card('rivet-shot')],enemies:[enemy(3,0,5)]});
    for (const policy of ['plan','fallback'] as const) {
      expect(chooseCombatAction(state,0,policy)).toEqual({kind:'step',pos:{x:1,y:0}});
    }
  });

  it('takes a safe approach around lethal terrain, even with no immediate hit',()=>{
    const state=createCombat(8,{deck:[card('strike')],enemies:[enemy(3,2)]});
    getHero(state).hp=3;
    setTerrain(state,{x:2,y:1},'FIRE');
    state.units[1].intent={kind:'guard',amount:1,range:0,direction:'up',name:state.units[1].name};
    expect(chooseCombatAction(state)).toEqual({kind:'step',pos:{x:1,y:2}});
  });

  it('follows a multi-turn approach even when the first step increases Manhattan distance',()=>{
    const state=createCombat(19,{deck:Array<Card>(8).fill(card('strike')),enemies:[enemy(3,1,65)]});
    getHero(state).pos={x:0,y:1};
    summonConstruct(state,{x:1,y:1},'shield-pillar');
    expect(chooseCombatAction(state).kind).toBe('step');
    while(state.turn<=6 && !state.log.some(e=>e.kind==='play')) {
      const action=chooseCombatAction(state);
      if(action.kind==='step') expect(freeStep(state,action.pos)).toBe(true);
      if(action.kind==='play') expect(playCard(state,action.index,action.pos)).toBe(true);
      if(action.kind==='end') endTurn(state);
    }
    expect(state.log.some(e=>e.kind==='play' && e.detail==='strike')).toBe(true);
  });

  it('saves charge when an idle turret has no target and spends it on an aligned turret',()=>{
    const state=createCombat(36,{deck:[card('socket-booster')],enemies:[enemy(4,2)]});
    state.freeSteps=0;
    const turret=summonConstruct(state,{x:1,y:0},'turret')!;
    expect(chooseCombatAction(state)).toEqual({kind:'end',guarded:false});
    turret.pos={x:1,y:2};
    expect(chooseCombatAction(state)).toEqual({kind:'play',index:0,pos:turret.pos});
  });

  it.each([3916708733,2983582038])('keeps open firing lanes and finishes an Artificer campaign without a play guard on seed %i', seed=>{
    const report=simulateRun(seed,'artificer');
    expect(report.outcome).toBe('victory');
    expect(report.guardedEnds).toBe(0);
    expect(report.maxBattleTurns).toBeLessThan(25);
  });

  it('bases draw decisions on visible cards even if a hidden curse would otherwise inflict a terminal penalty',()=>{
    const state=createCombat(42,{deck:[],enemies:[enemy(4,1)]});
    getHero(state).pos={x:0,y:0};
    getHero(state).hp=1;
    state.hand=[card('scribe')];
    state.drawPile=[card('strike'),card('debt')];
    const choice=chooseCombatAction(state);
    state.drawPile.reverse();
    expect(chooseCombatAction(state)).toEqual(choice);
  });
});

describe('run strategy',()=>{
  it('chooses a real resonance and an explicit discount for two costly attacks',()=>{
    const run=forge([card('brace'),card('avalanche'),card('frailty'),card('debt'),card('icebind')],1);
    const action=nextBotAction(run);
    expect(action).toMatchObject({kind:'fuse',refinement:'discount'});
    expect(applyBotAction(run,action)).toBe(true);
    expect(run.deck.find(c=>c.fusedFrom)?.resonance).toBe('colossus');
  });

  it('compares both material orders and powers a zero-cost pair when discount is redundant',()=>{
    const run=forge([card('measured-breath'),card('scribe'),card('frailty'),card('debt'),card('icebind')],1);
    const action=nextBotAction(run);
    expect(action).toMatchObject({kind:'fuse',refinement:'power'});
    expect(applyBotAction(run,action)).toBe(true);
    expect(run.deck.find(c=>c.fusedFrom)?.resonance).toBe('flow');
  });

  it('uses the once-per-run elevation through the public ancient-forge service',()=>{
    const run=forge([fuseCards(card('guard'),card('strike'))],2);
    run.forgeUsed!.fusion=true;
    const action=nextBotAction(run);
    expect(action).toEqual({kind:'elevate',index:0});
    expect(applyBotAction(run,action)).toBe(true);
    expect(run.mythicUsed).toBe(true);
    expect(run.deck[0].mythic).toBe(true);
    expect(nextBotAction(run).kind).not.toBe('elevate');
  });

  it('values charge and manual detonation according to the actual construct supply',()=>{
    const unprepared=deckProfile([card('guard'),card('strike')]);
    const workshop=deckProfile([card('hand-turret'),card('loose-core'),card('wound-coil')]);
    for(const id of ['charge-key','rig-collapse']) {
      expect(rewardValue(card(id),workshop)).toBeGreaterThan(rewardValue(card(id),unprepared));
    }
  });
});
