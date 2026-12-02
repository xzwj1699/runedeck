import { describe,expect,it } from 'vitest';
import { applyBotAction, nextBotAction } from '../ai/bot';
import { chooseCombatAction } from '../ai/tactics';
import type { HeroId } from '../cards/types';
import { charmTargets } from '../charms/actions';
import { applyCombatInput,type CombatInput } from '../combat/input';
import { cloneCombat,type CombatState } from '../combat/state';
import { canResetTurn } from '../combat/turnReset';
import { createRun,enterRoom,availableNodes,finishBattle,takeReward,type RunState } from '../run/runState';
import { importRun, shareRun } from '../run/serialization';
import { hasBeltSpace } from '../run/charmLoot';

function chooseStone(battle:CombatState):CombatInput|undefined {
  for(const [slot,charmId] of (battle.belt??[]).entries()){
    for(const pos of charmTargets(battle,slot)){
      const input={kind:'charm' as const,slot,charmId,pos};
      const trial=cloneCombat(battle);
      if(applyCombatInput(trial,input) && trial.outcome==='active') return input;
    }
  }
}

/** Follow the normal expedition until a stone really earned from a room is usable at turn start. */
function reachStone(seed:number,hero:HeroId) {
  const run=createRun(seed,hero);
  let plays=0;
  for(let i=0;i<1_000;i++){
    const battle=run.combat;
    if(battle && canResetTurn(battle) && battle.turnStart?.logLength===battle.log.length && battle.belt?.length) {
      const input=chooseStone(battle);
      if(input) return {run,input};
    }
    const action=nextBotAction(run,plays);
    if(!applyBotAction(run,action)) throw new Error('Expedition failed before stone use '+JSON.stringify(action));
    if(action.kind==='play') plays++;
    if(action.kind==='end' || action.kind==='finish') plays=0;
  }
  throw new Error('Expedition could not find a usable stone');
}

function win(run:RunState):void {
  let plays=0;
  for(let i=0;i<500 && run.combat?.outcome==='active';i++){
    const action=chooseCombatAction(run.combat,plays);
    expect(applyBotAction(run,action)).toBe(true);
    if(action.kind==='play') plays++;
    if(action.kind==='end') plays=0;
  }
  expect(run.combat?.outcome).toBe('victory');
}

/** Follow the map after settlement without buying any new supplies. */
function nextEncounter(run:RunState):CombatState {
  for(let i=0;i<30;i++){
    if(run.combat) return run.combat;
    if(run.phase==='map'){
      const next=availableNodes(run);
      const room=next.find(n=>n.type==='battle' || n.type==='elite')??next[0];
      expect(enterRoom(run,room.id)).toBe(true);
    } else if(run.phase==='shop' || run.phase==='forge' || run.phase==='treasure') expect(applyBotAction(run,{kind:'leave'})).toBe(true);
    else expect(applyBotAction(run,nextBotAction(run))).toBe(true);
  }
  throw new Error('Expedition did not reach its next battle');
}

describe('consumable settlement after a real combat rewind',()=>{
  it.each(['vanguard','elementalist','artificer','chronoblade'] as const)('%s persists the consumed allowance and belt across RD1, victory and a new encounter',hero=>{
    const seed=0x75c448b3;
    let {run,input}=reachStone(seed,hero);
    const original=structuredClone(run.combat!);
    expect(original.belt?.length).toBeGreaterThan(0);
    expect(applyCombatInput(run.combat!,input)).toBe(true);
    const first=structuredClone(run.combat!);
    run=importRun(shareRun(run))!;
    expect(run.combat).toEqual(first);
    expect(applyCombatInput(run.combat!,{kind:'reset'})).toBe(true);
    const {turnStart:_opening,...originalPosition}=original;
    expect(run.combat).toEqual({...originalPosition,turnResetUsed:true});
    run=importRun(shareRun(run))!;
    expect(applyCombatInput(run.combat!,{kind:'reset'})).toBe(false);
    expect(applyCombatInput(run.combat!,input)).toBe(true);
    const {turnStart:_spent,...spent}=first;
    expect(run.combat).toEqual({...spent,turnResetUsed:true});
    const belt=run.combat!.belt!.slice();
    win(run);
    const terminal=structuredClone(run.combat!);
    expect(applyCombatInput(run.combat!,{kind:'reset'})).toBe(false);
    expect(run.combat).toEqual(terminal);
    expect(finishBattle(run)).toBe(true);
    expect(run.belt).toEqual(belt);
    const saved=shareRun(run);
    run=importRun(saved)!;
    expect(finishBattle(run)).toBe(false);
    expect(shareRun(run)).toBe(saved);
    const drop=run.reward?.charm;
    const settled=drop && hasBeltSpace(run)?[...belt,drop]:belt;
    expect(takeReward(run,null)).toBe(true);
    expect(run.belt).toEqual(settled);expect(takeReward(run,null)).toBe(false);
    const next=nextEncounter(run);
    expect(next.belt??[]).toEqual(settled);
    expect(canResetTurn(next)).toBe(true);
    expect(applyCombatInput(next,{kind:'reset'})).toBe(true);
    expect(next.belt??[]).toEqual(settled);
  });
});
