import { describe, expect, it } from 'vitest';
import { vanguardCards } from '../cards/vanguard';
import { createCombat, getHero } from '../combat/state';
import { makeStarterEnemies } from '../combat/starterEnemies';
import { createRun } from '../run/runState';
import { applyBotAction, nextBotAction } from './bot';
import { chooseCombatAction, MAX_PLAYS_PER_TURN } from './tactics';

const card = (id:string)=>vanguardCards.find(c=>c.id===id)!;

describe('tactical bot',()=>{
  it('chooses the lethal chasm push over a stronger printed hit and leaves the live position unchanged until committed',()=>{
    const run=createRun(41);
    const state=createCombat(41,{enemies:[makeStarterEnemies()[0]]});
    run.phase='combat';run.combat=state;
    const foe=state.units[1];
    getHero(state).pos = { x: 2, y: 1 };
    foe.hp=foe.maxHp=30;
    state.tiles[9]='CHASM';
    state.hand=[card('strike'),card('shove')];
    const before=JSON.stringify(run);
    const action=nextBotAction(run);
    expect(action).toEqual({kind:'play',index:1,pos:foe.pos});
    expect(JSON.stringify(run)).toBe(before);
    expect(applyBotAction(run,action)).toBe(true);
    expect(state.outcome).toBe('victory');
    expect(state.bonusGold).toBe(5);
  });

  it('looks through the enemy turn to preserve lethal HP when printed damage cannot win',()=>{
    const state=createCombat(12,{enemies:[makeStarterEnemies()[0]]});
    state.hand=[card('strike'),card('guard')];state.energy=1;state.freeSteps=0;
    getHero(state).hp=3;
    expect(chooseCombatAction(state)).toEqual({kind:'play',index:1,pos:getHero(state).pos});
  });

  it('can dodge the telegraphed row by moving, and emits explicit end-turn guard diagnostics',()=>{
    const state=createCombat(12,{enemies:[makeStarterEnemies()[0]]});
    state.hand=[card('dash')];state.freeSteps=0;getHero(state).hp=1;
    const action=chooseCombatAction(state);
    expect(action.kind).toBe('play');
    if(action.kind==='play') expect(action.pos.y).not.toBe(1);
    expect(chooseCombatAction(state,MAX_PLAYS_PER_TURN)).toEqual({kind:'end',guarded:true});
  });

  it('does not prefer a different destination based on the hidden order of next-turn cards',()=>{
    const state=createCombat(8);
    state.hand=[card('strike'),card('shove'),card('guard')];
    const a=chooseCombatAction(state);
    state.drawPile.reverse();
    expect(chooseCombatAction(state)).toEqual(a);
  });
});
