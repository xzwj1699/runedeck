import { describe, expect, it } from 'vitest';
import { charms, type CharmId } from '../charms/catalog';
import { applyCombatInput } from '../combat/input';
import { createProfile, observeRun, readProfile, writeProfile } from '../meta/profile';
import { createRun, enterRoom } from './runState';
import { deserializeRun, importRun, shareRun } from './serialization';

function encounter(belt:CharmId[]) {
  const run=createRun(19);
  run.belt=[...belt];
  enterRoom(run,run.map[0].id);
  return run;
}

describe('符石存档与远征手册',()=>{
  it('restores a pre-belt expedition without a draw, RNG advance or fabricated consumable',()=>{
    const run=encounter([]);
    const old=JSON.stringify(run,(key,value:unknown)=>key==='belt'?undefined:value);
    const loaded=deserializeRun(old)!;
    expect(loaded.belt).toEqual([]);
    expect(loaded.combat?.belt??[]).toEqual([]);
    expect(loaded.rng).toBe(run.rng);
    expect(loaded.combat?.hand).toEqual(run.combat?.hand);
    expect(importRun(shareRun(loaded))).toEqual(loaded);
  });

  it('exports unspent and spent slots, the pending echo and the refundable opening exactly',()=>{
    const run=encounter(['echo-stone','energy-stone','energy-stone']);
    const battle=run.combat!;
    const pos=battle.units.find(u=>u.kind==='hero')!.pos;
    expect(applyCombatInput(battle,{kind:'charm',slot:0,charmId:'echo-stone',pos})).toBe(true);
    const loaded=importRun(shareRun(run))!;
    expect(loaded.combat?.belt).toEqual(['energy-stone','energy-stone']);
    expect(loaded.combat?.charmEcho).toBe(true);
    expect(applyCombatInput(loaded.combat!,{kind:'reset'})).toBe(true);
    expect(loaded.combat?.belt).toEqual(['echo-stone','energy-stone','energy-stone']);
    expect(loaded.combat?.charmEcho).toBeUndefined();
    expect(importRun(shareRun(loaded))).toEqual(loaded);
  });

  it('checks ids and slot capacity in owned, shop, reward, combat and turn-opening data',()=>{
    const run=encounter(['energy-stone']);
    const battle=run.combat!;
    const invalid=['missing-stone'];
    const load=(value:unknown)=>deserializeRun(JSON.stringify(value));
    expect(load({...run,belt:invalid})).toBeUndefined();
    expect(load({...run,belt:Array(4).fill('energy-stone')})).toBeUndefined();
    expect(load({...run,relics:[...run.relics,'wide-belt'],belt:Array(5).fill('energy-stone')})).toBeDefined();
    expect(load({...run,combat:{...battle,belt:invalid}})).toBeUndefined();
    expect(load({...run,combat:{...battle,charmEcho:'yes'}})).toBeUndefined();
    expect(load({...run,combat:{...battle,turnStart:{...battle.turnStart,position:{...battle.turnStart!.position,belt:invalid}}}})).toBeUndefined();
    expect(load({...run,reward:{cards:[],gold:1,charm:'missing'}})).toBeUndefined();
    expect(load({...run,shop:{offers:[{kind:'charm',id:'stone',price:1,sold:false,charm:'missing'}]}})).toBeUndefined();
  });

  it('retains discoveries from the shop, loot, belt and battle through a profile round trip',()=>{
    const run=encounter(['energy-stone']);
    run.shop={offers:[{kind:'charm',id:'charm',sold:false,price:10,charm:'insight-stone'}]};
    run.reward={gold:1,cards:[],charm:'stride-stone'};
    run.combat!.belt=['healing-dew'];
    const profile=createProfile();
    observeRun(profile,run);
    observeRun(profile,run);
    const found=readProfile(writeProfile(profile)).discovered.filter(key=>key.startsWith('charm:')).sort();
    expect(found).toEqual(['charm:energy-stone','charm:healing-dew','charm:insight-stone','charm:stride-stone']);
    expect(charms).toHaveLength(20);
  });
});
