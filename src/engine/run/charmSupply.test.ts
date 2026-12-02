import { describe,expect,it } from 'vitest';
import { applyBotAction,nextBotAction } from '../ai/bot';
import { useCharm } from '../charms/actions';
import { charmCatalog, type CharmId } from '../charms/catalog';
import { getHero } from '../combat/state';
import { PRNG } from '../prng';
import { charmLoot, charmPrices } from './charmLoot';
import { canChooseEvent, eventCatalog } from './events';
import type { RoomType } from './mapGen';
import { claimRewardCharm,createRun,discardRunCharm,enterRoom,finishBattle,resolveEvent,takeReward,type RunState } from './runState';
import { importRun,shareRun } from './serialization';
import { purchase } from './shop';

function enter(type:RoomType,stones:CharmId[]=[],relics:string[]=[],seed=0) {
  const run=createRun(seed);
  run.belt=[...stones];run.relics.push(...relics);run.map[0].type=type;
  expect(enterRoom(run,run.map[0].id)).toBe(true);
  return run;
}
function finish(run:RunState) {
  let plays=0;
  for(let i=0;run.phase==='combat' && i<250;i++) {
    const action=nextBotAction(run,plays);
    expect(applyBotAction(run,action)).toBe(true);
    if(action.kind==='play') plays++;
    if(action.kind==='end') plays=0;
  }
  expect(run.phase).toBe('reward');
}
describe('seeded charm supplies',()=>{
  it('rolls actual catalog items with a separate seed stream and improves the drop chance in stronger rooms',()=>{
    const sample=new PRNG(2507);
    const counts={battle:0,elite:0,boss:0},seen=new Set<CharmId>();
    for(let i=0;i<1800;i++){
      const seed=sample.nextU32();
      for(const source of ['battle','elite','boss'] as const){
        const a=charmLoot(seed,source);
        if(a){counts[source]++;seen.add(a.id);expect(charmCatalog.get(a.id)).toEqual(a);}
        expect(charmLoot(seed,source)).toEqual(a);
      }
    }
    expect(counts.battle).toBeGreaterThan(450);expect(counts.battle).toBeLessThan(800);
    expect(counts.elite).toBeGreaterThan(1150);expect(counts.elite).toBeLessThan(1500);
    expect(counts.boss).toBe(1800);expect(seen.size).toBe(20);
  });

  it('resumes and consumes the combat belt, then takes a dropped charm once without taking the gold or cards twice',()=>{
    let run:RunState|undefined;
    for(let seed=0;seed<20;seed++){
      const attempt=enter('battle',['stride-stone'],[],seed);
      expect(useCharm(attempt.combat!,0,getHero(attempt.combat!).pos)).toBe(true);
      expect(attempt.belt).toEqual(['stride-stone']);
      const saved=importRun(shareRun(attempt))!;
      expect(saved.combat!.belt).toEqual([]);
      expect(discardRunCharm(saved,0)).toBe(false);
      finish(saved);
      expect(saved.belt).toEqual([]);
      if(saved.reward?.charm){run=saved;break;}
    }
    if(!run?.reward?.charm)throw new Error('No charm dropped on the sample expedition openings');
    const {charm,cards,gold}=run.reward,coins=run.gold,size=run.deck.length,seed=run.rng;
    expect(claimRewardCharm(run)).toBe(true);expect(claimRewardCharm(run)).toBe(false);
    expect([run.phase,run.belt,run.gold,run.deck.length,run.rng]).toEqual(['reward',[charm],coins,size,seed]);
    expect(run.reward.cards).toEqual(cards);
    expect(takeReward(run,0)).toBe(true);expect(takeReward(run,0)).toBe(false);
    expect([run.gold,run.deck.length,run.belt]).toEqual([coins+gold,size+1,[charm]]);
  });

  it('preserves old stones and the shop price when full, sells once after a discard, and prices by rarity',()=>{
    const full:CharmId[]=['stride-stone','insight-stone','tidal-stone'];
    const run=enter('shop',full);
    const offer=run.shop!.offers.find(o=>o.kind==='charm')!;
    const stone=charmCatalog.get(offer.charm!)!;
    expect(offer.price).toBe(charmPrices[stone.rarity]);
    run.gold=100;
    const original=shareRun(run);
    expect(purchase(run,offer.id)).toBe(false);expect(discardRunCharm(run,-1)).toBe(false);
    expect(shareRun(run)).toBe(original);
    expect(discardRunCharm(run,1)).toBe(true);expect(purchase(run,offer.id)).toBe(true);
    expect(purchase(run,offer.id)).toBe(false);expect(run.gold).toBe(100-offer.price);
    expect(run.belt).toEqual([full[0],full[2],stone.id]);
    expect(importRun(shareRun(run))).toEqual(run);
  });

  it('keeps a drop claimable on a full belt and allows intentionally leaving it behind',()=>{
    const run=createRun(1);
    run.phase='reward';run.belt=['energy-stone','echo-stone','insight-stone'];
    run.reward={gold:10,cards:[],charm:'healing-dew'};
    expect(claimRewardCharm(run)).toBe(false);
    expect(run.reward.charm).toBe('healing-dew');
    run.relics.push('wide-belt');
    expect(claimRewardCharm(run)).toBe(true);expect(run.belt).toHaveLength(4);
    run.belt!.push('melt-stone');run.reward.charm='spike-stone';
    expect(takeReward(run,null)).toBe(true);
    expect(run.belt).not.toContain('spike-stone');
  });

  it.each(['garden','moth','shoal'])('%s offers a named charm and requires room before committing any event effect',id=>{
    const run=enter('event',['energy-stone','echo-stone','insight-stone']);
    run.eventId=id;
    const choices=eventCatalog.get(id)!.choices,i=choices.findIndex(c=>c.outcome.charm);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(canChooseEvent(run,id,i)).toBe(false);
    expect(resolveEvent(run,i)).toBe(false);expect(run.phase).toBe('event');
    expect(discardRunCharm(run,2)).toBe(true);
    expect(resolveEvent(run,i)).toBe(true);expect(run.belt?.at(-1)).toBe(choices[i].outcome.charm);
    expect(resolveEvent(run,i)).toBe(false);
  });

  it('awards one rare Starlight Satchel charm on boss entry only, preserves a full belt, and honors Wide Belt',()=>{
    const initial:CharmId[]=['purify-stone','energy-stone','forge-stone'];
    const normal=enter('battle',[],['starlight-satchel']);
    expect(normal.combat!.belt??[]).toEqual([]);
    const full=enter('boss',initial,['starlight-satchel']);
    expect(full.combat!.belt).toEqual(initial);
    const extended=enter('boss',initial,['wide-belt','starlight-satchel']);
    const belt=extended.combat!.belt!;
    expect(belt.slice(0,3)).toEqual(initial);expect(belt).toHaveLength(4);
    expect(charmCatalog.get(belt[3])?.rarity).toBe('rare');
    expect(importRun(shareRun(extended))?.combat!.belt).toEqual(belt);
    // Simulate ending the expedition so a failure cannot restore consumed stones to the outgoing belt.
    expect(useCharm(extended.combat!,1,getHero(extended.combat!).pos)).toBe(true);
    getHero(extended.combat!).hp=0;extended.combat!.outcome='defeat';
    expect(finishBattle(extended)).toBe(true);
    expect(extended.belt).toEqual([initial[0],initial[2],belt[2]]);
    expect(extended.phase).toBe('defeat');
  });
});
