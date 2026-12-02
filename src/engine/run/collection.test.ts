import { describe,expect,it } from 'vitest';
import { nextBotAction,applyBotAction } from '../ai/bot';
import { createRun,takeReward,claimRewardCharm,discardRunCharm,rest,campHealing } from './runState';
import { serializeRun,deserializeRun } from './serialization';
import { remainingRoomActions } from './roomChoices';
import type { CharmId } from '../charms/catalog';

function reward(belt:CharmId[]=[]){
  const run=createRun(44);
  run.nodeId=run.map[0].id;run.visited=[run.nodeId];run.phase='reward';run.belt=[...belt];
  run.reward={gold:19,cards:[run.deck[0]],charm:'echo-stone'};
  return run;
}
describe('settling battle loot',()=>{
  it.each([0,null])('stows the same drop with a chosen or skipped card (%s), atomically',index=>{
    const run=reward(),before=serializeRun(run),gold=run.gold,deck=run.deck.length;
    for(const bad of [NaN,-1,1,1.2]) expect(takeReward(run,bad)).toBe(false);
    expect(takeReward(run,index,true)).toBe(false);
    expect(serializeRun(run)).toBe(before);
    expect(takeReward(run,index)).toBe(true);
    expect(run.belt).toEqual(['echo-stone']);expect(run.gold).toBe(gold+19);
    expect(run.deck).toHaveLength(deck+Number(index!==null));
    const saved=deserializeRun(serializeRun(run))!;
    expect(saved).toEqual(run);
    expect(takeReward(saved,index)).toBe(false);expect(claimRewardCharm(saved)).toBe(false);
    expect(saved).toEqual(run);
  });
  it('keeps a manually collected charm through reload without a second copy',()=>{
    const run=reward(['echo-stone']);
    expect(claimRewardCharm(run)).toBe(true);
    const saved=deserializeRun(serializeRun(run))!;
    expect(saved.phase).toBe('reward');expect(takeReward(saved,0)).toBe(true);
    expect(saved.belt).toEqual(['echo-stone','echo-stone']);
  });
  it.each([3,5])('preserves a full %i-slot belt, and stows after making one slot available',capacity=>{
    const stones=Array<CharmId>(capacity).fill('blink-stone');
    for(const makeRoom of [false,true]){
      const run=reward(stones);
      if(capacity===5)run.relics.push('wide-belt');
      if(makeRoom) expect(discardRunCharm(run,1)).toBe(true);
      expect(takeReward(run,null)).toBe(true);
      expect(run.belt).toEqual(makeRoom?[...stones.slice(1),'echo-stone']:stones);
    }
  });
  it.each([false,true])('collects once before the third-act branch (open rift = %s)',open=>{
    const run=reward();run.act=3;run.map[0].type='boss';run.keys=['red','blue','gold'];
    expect(takeReward(run,0,open)).toBe(true);
    expect([run.act,run.phase]).toEqual(open?[4,'map']:[3,'victory']);
    expect(run.belt).toEqual(['echo-stone']);expect(takeReward(run,0,open)).toBe(false);
  });
});
describe('camp health eligibility',()=>{
  it.each([0,1])('rejects resting at or above the cap (over by %s) without spending the camp',extra=>{
    const run=createRun(15);run.phase='campfire';run.hp+=extra;
    const before=serializeRun(run);
    expect(campHealing(run)).toBe(0);expect(rest(run)).toBe(false);
    expect(serializeRun(run)).toBe(before);expect(remainingRoomActions(run)).not.toContain('rest');
    run.hp=run.maxHp-1;expect(campHealing(run)).toBe(1);expect(rest(run)).toBe(true);
    expect([run.hp,run.phase]).toEqual([run.maxHp,'map']);
  });
  it('upgrades a free card or leaves when the fully healed bot has no paid upgrade',()=>{
    const run=createRun(3);run.phase='campfire';run.deck=[run.deck.find(c=>c.cost===0)!];
    const upgrade=nextBotAction(run);expect(upgrade).toEqual({kind:'upgrade',index:0});
    expect(applyBotAction(run,upgrade)).toBe(true);
    run.phase='campfire';
    const leave=nextBotAction(run);expect(leave).toEqual({kind:'leave'});expect(applyBotAction(run,leave)).toBe(true);
  });
});
