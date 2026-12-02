import {describe,expect,it} from 'vitest';
import {damage} from '../board';
import {fuseDeck} from '../cards/fusion';
import {refreshOutcome,getHero} from '../combat/state';
import {captureTurnStart,resetTurn} from '../combat/turnReset';
import {createCustomRun} from './custom';
import {endingStats,restartRun} from './runEnding';
import {createRun,enterRoom,enterTower,finishBattle,retireTower} from './runState';
import {deserializeRun,importRun,shareRun} from './serialization';

describe('expedition casualty ledger',()=>{
  it('counts actual defeated opponents once, including a summoned fighter and a boss in a lost fight',()=>{
    const run=createRun(1);
    enterRoom(run,run.map[0].id);
    const battle=run.combat!,foe=battle.units[1];
    const extra=(id:string,templateId:string)=>({...foe,id,templateId,ownerId:foe.id,hp:2,maxHp:2,block:0});
    const fighter=extra('minion','rift-minion'),pillar=extra('pillar','rock-pillar'),mirror=extra('mirror','star-mirror');
    const device={...extra('friend','turret'),kind:'construct' as const},unlogged=extra('unlogged','rift-minion');
    battle.units.push(fighter,pillar,mirror,device,unlogged);
    foe.boss=true;battle.turn=3;
    captureTurnStart(battle);
    damage(battle,fighter,6,true);
    expect(resetTurn(battle)).toBe(true);
    expect(finishBattle(run)).toBe(false);
    expect(run.defeated).toEqual({enemies:0,bosses:0});
    for(const id of [foe.id,fighter.id,pillar.id,device.id]){
      const target=battle.units.find(unit=>unit.id===id)!;
      damage(battle,target,target.hp,true);
    }
    battle.units.find(unit=>unit.id===unlogged.id)!.hp=0;
    const hero=getHero(battle);
    damage(battle,hero,hero.hp,true);
    refreshOutcome(battle);
    expect(battle.log).toContainEqual({kind:'vanish',unitId:mirror.id,detail:'owner-defeated'});
    expect(battle.outcome).toBe('defeat');
    expect(finishBattle(run)).toBe(true);
    expect(run.defeated).toEqual({enemies:2,bosses:1});
    expect(finishBattle(run)).toBe(false);
    expect(importRun(shareRun(run))?.defeated).toEqual(run.defeated);
  });

  it('marks mid-journey legacy totals as partial, while a completely unrecorded ending remains unknown',()=>{
    const run=createRun(1);
    delete run.defeated;
    run.visited.push('earlier-room');
    enterRoom(run,run.map[0].id);
    const restored=importRun(shareRun(run))!;
    expect(endingStats(restored).defeated).toBeUndefined();
    const c=restored.combat!;
    for(const unit of c.units) if(unit.kind==='enemy') damage(c,unit,unit.hp,true);
    refreshOutcome(c);
    expect(finishBattle(restored)).toBe(true);
    expect(importRun(shareRun(restored))?.defeated).toEqual({enemies:1,bosses:0,partial:true});
  });
  it('keeps a boss surviving at the phase boundary out of the ledger when its escorts have fallen',()=>{
    const run=createRun(27);
    const node=run.map[0];node.type='boss';enterRoom(run,node.id);
    const c=run.combat!,boss=c.units.find(u=>u.boss)!,escort=c.units.find(u=>u.kind==='enemy' && !u.ownerId && !u.boss)!;
    damage(c,boss,boss.maxHp,true);
    damage(c,escort,escort.hp,true);
    refreshOutcome(c);
    expect(boss.phase).toBe(2);expect(boss.hp).toBeGreaterThan(0);
    const hero=getHero(c);damage(c,hero,hero.hp,true);refreshOutcome(c);
    expect(finishBattle(run)).toBe(true);
    expect(run.defeated).toEqual({enemies:1,bosses:0});
  });
  it('separates tower defeats from the completed expedition and counts permanent fused cards and relics',()=>{
    const run=createRun(5);
    run.phase='victory';run.act=3;run.defeated={enemies:55,bosses:3};
    const product=fuseDeck(run.deck,0,1)!;
    run.deck.push({...product,temporary:true});
    expect(endingStats(run)).toMatchObject({fusions:1,relics:1,defeated:{enemies:55,bosses:3}});
    expect(enterTower(run)).toBe(true);
    expect(endingStats(run).defeated).toEqual({enemies:0,bosses:0});
    expect(retireTower(run)).toBe(true);
    expect(run.defeated).toEqual({enemies:55,bosses:3});
    expect(restartRun(run)).toEqual(createRun(5));
  });
  it.each([{enemies:-1,bosses:0},{enemies:1,bosses:2},{enemies:1.4,bosses:1},
    {enemies:1,bosses:0,partial:'yes'},{}])('rejects malformed encounter totals %o',defeated=>{
    const run=createRun(1);
    expect(deserializeRun(JSON.stringify({...run,defeated}))).toBeUndefined();
  });
});
describe('restart as a fresh expedition',()=>{
  it('preserves original hero and ascension; both retries shed old identity, damage, progress and equipment',()=>{
    const run=createRun(170,'artificer',{ascension:5});
    expect(restartRun(run)).toBeUndefined();
    run.phase='defeat';run.hp=0;run.gold=10;run.journalId=21;run.defeated={enemies:11,bosses:1};
    const snapshot=JSON.stringify(run);
    expect(restartRun(run)).toEqual(createRun(170,'artificer',{ascension:5}));
    expect(restartRun(run,0)).toEqual(createRun(0,'artificer',{ascension:5}));
    expect(restartRun(run,-1)).toBeUndefined();
    expect(JSON.stringify(run)).toBe(snapshot);
  });
  it('uses the same dated daily on retry and ordinary play for any request with an explicit seed',()=>{
    const run=createRun(0,'elementalist',{daily:'20260228'});run.phase='victory';
    expect(restartRun(run)).toEqual(createRun(0,'elementalist',{daily:'20260228'}));
    expect(restartRun(run,run.seed)).toEqual(createRun(run.seed,'elementalist'));
    expect(restartRun(run,37)).toEqual(createRun(37,'elementalist'));
  });
  it('reapplies custom starting modifiers through their factory and leaves the original configuration untouched',()=>{
    const config={seed:44,hero:'chronoblade' as const,mutators:['field-kit','twin-heirlooms','mixed-deck'] as const};
    const run=createCustomRun({...config,mutators:[...config.mutators]});run.phase='defeat';run.belt=[];
    for(const seed of [44,58]){
      const next=restartRun(run,seed===44?undefined:seed)!;
      expect(next).toEqual(createCustomRun({...config,seed,mutators:[...config.mutators]}));
      expect(next.custom).not.toBe(run.custom);
    }
  });
});
