import { describe,expect,it } from 'vitest';
import { applyBotAction,nextBotAction } from '../ai/bot';
import { enemyCatalog } from '../combat/enemies/catalog';
import { getHero } from '../combat/state';
import { generateMap } from './mapGen';
import { createRun,canClaimKey,canEnterRift,canEnterTower,canRetireTower,claimKey,enterRoom,enterTower,
  finishBattle,retireTower,takeReward,towerFloor,towerPressure,type RunState } from './runState';
import { deserializeRun,importRun,serializeRun,shareRun } from './serialization';

const seed=2654393344;
function drive(run:RunState,done:(r:RunState)=>boolean,visit?:(r:RunState)=>void,rift=false) {
  let plays=0;
  for(let i=0;i<4000;i++){
    if(done(run)) return;
    const action=nextBotAction(run,plays,'plan',rift?'rift':'standard');
    if(!applyBotAction(run,action)) throw new Error('Rejected '+action.kind+' on floor '+towerFloor(run));
    if(action.kind==='play') plays++;
    if(action.kind==='enter' || action.kind==='end') plays=0;
    visit?.(run);
  }
  throw new Error('Journey exceeded action budget');
}
let ordinary:string,hidden:string;
function victory(rift=false) {
  const cached=rift?hidden:ordinary;
  if(cached) return deserializeRun(cached)!;
  const run=createRun(seed,'elementalist');
  drive(run,r=>r.phase==='victory',undefined,rift);
  if(rift) hidden=serializeRun(run);else ordinary=serializeRun(run);
  return run;
}

describe('post-victory tower',()=>{
  it.each([false,true])('continues from a real %s rift ending with the same permanent equipment and base expedition',rift=>{
    const run=victory(rift);
    expect(run.act).toBe(rift?4:3);
    expect(run.deck.some(c=>c.mythic)).toBe(true);
    expect(run.deck.some(c=>c.sigils.length>=2)).toBe(true);
    const before=deserializeRun(serializeRun(run))!;
    expect(canEnterTower(run)).toBe(true);
    expect(enterTower(run)).toBe(true);
    for(const key of ['deck','mythicUsed','relics','gold','hero','maxHp','keys','ascension','journalId','rng','visited'] as const) {
      expect(run[key]).toEqual(before[key]);
    }
    expect(run.hp).toBe(Math.min(run.maxHp,before.hp+Math.ceil(before.maxHp*.25)));
    expect([run.phase,run.act,run.tower,towerFloor(run),run.nodeId]).toEqual(['map',1,{cycle:1,rooms:0,defeated:{enemies:0,bosses:0}},1,null]);
    expect(run.map).toEqual(generateMap(seed,1,1));
    const saved=serializeRun(run);
    expect(enterTower(run)).toBe(false);
    expect(takeReward(run,null)).toBe(false);
    expect(finishBattle(run)).toBe(false);
    expect(serializeRun(run)).toBe(saved);
    expect(importRun(shareRun(run))).toEqual(run);
  });
  it('allows voluntary retirement on a map only and never reopens a retired or defeated tower',()=>{
    const run=victory();
    expect(retireTower(run)).toBe(false);
    enterTower(run);
    const entry=deserializeRun(serializeRun(run))!;
    expect(canRetireTower(run)).toBe(true);
    expect(enterRoom(run,run.map[0].id)).toBe(true);
    const inBattle=serializeRun(run);
    expect(retireTower(run)).toBe(false);
    expect(serializeRun(run)).toBe(inBattle);
    drive(run,r=>r.phase==='reward');
    expect(retireTower(run)).toBe(false);
    expect(takeReward(run,null)).toBe(true);
    expect(retireTower(run)).toBe(true);
    expect(run).toMatchObject({phase:'victory',tower:{cycle:1,rooms:1,retired:true}});
    expect(deserializeRun(serializeRun(run))).toEqual(run);
    expect(canEnterTower(run)).toBe(false);
    expect(retireTower(run)).toBe(false);
    enterRoom(entry,entry.map[0].id);
    getHero(entry.combat!).hp=0;entry.combat!.outcome='defeat';
    expect(finishBattle(entry)).toBe(true);
    expect(entry.phase).toBe('defeat');
    expect(canEnterTower(entry)).toBe(false);
    expect(retireTower(entry)).toBe(false);
    expect(deserializeRun(serializeRun(entry))).toEqual(entry);
  });
  it('keeps all rooms connected across two complete cycles, with unique history and a payable, repeatable third-cycle encounter',()=>{
    const run=victory();
    const original=run.visited.length;
    enterTower(run);
    const floors=new Set<number>(),seenMaps=new Map<number,string>();
    const hero=run.hero;
    drive(run,r=>r.tower!.rooms===73,r=>{
      floors.add(towerFloor(r));
      if(r.phase==='map' && r.nodeId===null && !seenMaps.has(towerFloor(r))) seenMaps.set(towerFloor(r),serializeRun(r));
      expect(r.visited.length).toBe(original+r.tower!.rooms);
      expect(r.hero).toBe(hero);
      expect(riftUnavailable(r)).toBe(true);
    });
    expect([...floors]).toEqual([1,2,3,4,5,6,7]);
    expect(run).toMatchObject({act:1,tower:{cycle:3,rooms:73},phase:'combat',nodeId:'t3-a1r0l1'});
    expect(new Set(run.visited).size).toBe(run.visited.length);
    for(const raw of seenMaps.values()) expect(deserializeRun(raw)).toBeDefined();
    const clone=importRun(shareRun(run))!;
    drive(run,r=>r.phase==='reward');drive(clone,r=>r.phase==='reward');
    expect(serializeRun(run)).toBe(serializeRun(clone));
    const gold=run.gold,reward=run.reward!;
    expect(takeReward(run,0)).toBe(true);
    expect(run.gold).toBe(gold+reward.gold);
    expect(takeReward(run,0)).toBe(false);
    expect(retireTower(run)).toBe(true);
    expect(run.tower?.rooms).toBe(73);
  });
  it.each([0,10])('applies three measured HP and Strength increments on top of the original A%i encounter rules',ascension=>{
    const hp:number[]=[],strength:number[]=[];
    for(const cycle of [0,1,2,3]) {
      const run=createRun(seed,'vanguard',{ascension});
      if(cycle>0){
        run.tower={cycle,rooms:(cycle-1)*36};
        run.map=generateMap(seed,1,cycle);
      }
      expect(enterRoom(run,run.map[0].id)).toBe(true);
      const foe=run.combat!.units[1],base=enemyCatalog.get(foe.templateId)!.hp;
      expect(towerPressure(cycle)).toEqual({hpPercent:30*cycle,strength:2*cycle});
      expect(foe.maxHp).toBe(Math.ceil(base*(ascension?120:100)*(100+30*cycle)/10000));
      expect(foe.strength??0).toBe((ascension?3:0)+cycle*2);
      hp.push(foe.maxHp);strength.push(foe.strength??0);
      expect(run.ascension).toBe(ascension);
    }
    expect(hp.every((n,i)=>i===0 || n>hp[i-1])).toBe(true);
    expect(strength).toEqual(ascension?[3,5,7,9]:[0,2,4,6]);
  });
  it('disallows all tower key exchanges and rejects a fourth-act gate without collecting its reward',()=>{
    const run=victory(true);enterTower(run);
    drive(run,r=>r.phase==='reward' && r.act===3 && r.map.find(n=>n.id===r.nodeId)?.type==='boss');
    const before=serializeRun(run);
    expect(canEnterRift(run)).toBe(false);
    expect(takeReward(run,0,true)).toBe(false);
    expect(serializeRun(run)).toBe(before);
    expect(takeReward(run,null)).toBe(true);
    expect(run).toMatchObject({tower:{cycle:2,rooms:36},act:1,nodeId:null,phase:'map'});
    for(const [node,key] of [['elite','red'],['treasure','blue'],['campfire','gold']] as const){
      const room=deserializeRun(serializeRun(run))!;
      delete room.keys;
      room.map[0].type=node;
      enterRoom(room,room.map[0].id);
      if(node==='elite') drive(room,r=>r.phase==='reward');
      const untouched=serializeRun(room);
      expect(claimKey(room,key)).toBe(false);
      expect(serializeRun(room)).toBe(untouched);
    }
  });
  it('rejects malformed or detached tower progress and restores ordinary pre-tower saves',()=>{
    const run=victory(); const legacy=serializeRun(run);
    expect(deserializeRun(legacy)?.tower).toBeUndefined();
    enterTower(run);enterRoom(run,run.map[0].id);
    const raw=serializeRun(run);
    for(const tower of [undefined,null,{cycle:0,rooms:1},{cycle:1.5,rooms:1},{cycle:2,rooms:1},
      {cycle:1,rooms:2},{cycle:1,rooms:1,retired:true},{cycle:1,rooms:1,retired:'yes'}]){
      expect(deserializeRun(JSON.stringify({...run,tower}))).toBeUndefined();
    }
    expect(deserializeRun(JSON.stringify({...run,visited:run.visited.slice(0,-1)}))).toBeUndefined();
    expect(deserializeRun(JSON.stringify({...run,nodeId:null}))).toBeUndefined();
    expect(deserializeRun(raw.replaceAll('t1-a1','t1-a2'))).toBeUndefined();
    expect(deserializeRun(raw)).toEqual(run);
  });
  it('allows deterministic daily continuations independently of the original date and Ascension settings',()=>{
    const daily=createRun(0,'elementalist',{daily:'20261202'});
    drive(daily,r=>r.phase==='victory');
    const challenge=daily.daily;
    expect(enterTower(daily)).toBe(true);
    expect(daily.daily).toEqual(challenge);
    expect(daily.seed).toBe(20261202);
    expect(importRun(shareRun(daily))).toEqual(daily);
  });
  it('generates fresh deterministic seed layouts without orphaned references at every cycle',()=>{
    const normal=generateMap(7,2),shapes=new Set<string>();
    for(let cycle=1;cycle<=12;cycle++){
      const map=generateMap(7,2,cycle),ids=new Set(map.map(n=>n.id));
      expect(map).toEqual(generateMap(7,2,cycle));
      expect(map.every(n=>n.id.startsWith('t'+cycle+'-a2') && n.next.every(id=>ids.has(id)))).toBe(true);
      const shape=(nodes:typeof map)=>nodes.map(n=>n.type+'/'+n.next.map(id=>id.slice(id.lastIndexOf('r'))).join(',')).join('|');
      expect(shape(map)).not.toBe(shape(normal));
      shapes.add(shape(map));
    }
    expect(shapes.size).toBe(12);
  });
});

function riftUnavailable(run:RunState){
  return !canEnterRift(run) && (['red','blue','gold'] as const).every(key=>!canClaimKey(run,key));
}
