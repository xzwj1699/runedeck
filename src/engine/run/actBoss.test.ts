import { describe,expect,it } from 'vitest';
import { enemyPool,makeEnemy } from '../combat/enemies/catalog';
import { createEncounter } from '../combat/enemies/encounters';
import { createCombat } from '../combat/state';
import { PRNG } from '../prng';
import { actBoss } from './actBoss';
import { createCustomRun } from './custom';
import { generateMap } from './mapGen';
import { createRun,enterRoom,type RunState } from './runState';
import { deserializeRun,serializeRun } from './serialization';

function atBossDoor(run:RunState,act:number,cycle=0):string {
  run.act=act;
  if(act===4) run.keys=['red','blue','gold'];
  if(cycle) run.tower={cycle,rooms:8};
  run.map=generateMap(run.seed,act,cycle);
  const boss=run.map.find(n=>n.type==='boss')!;
  run.nodeId=run.map.find(n=>n.next.includes(boss.id))?.id??null;
  run.visited=run.nodeId?[run.nodeId]:[];
  return boss.id;
}
describe('chapter boss identity',()=>{
  it('keeps advance intel stable from the first map through different routes while sampling every boss pairing',()=>{
    const routes=new Set<string>();
    for(let seed=0;seed<64;seed++){
      const run=createRun(seed);
      routes.add([1,2,3].map(act=>{
        run.act=act;
        const id=actBoss(run).id;
        run.rng=new PRNG(run.rng).nextU32();
        const door=atBossDoor(run,act);
        const before=serializeRun(run);
        expect(actBoss(run).id).toBe(id);
        expect(serializeRun(run)).toBe(before);
        const restored=deserializeRun(before)!;
        expect(enterRoom(restored,door)).toBe(true);
        expect(restored.combat?.units.find(u=>u.boss)?.templateId).toBe(id);
        return id;
      }).join('/'));
    }
    expect(routes.size).toBe(8);
  });
  it.each([
    {name:'daily',run:()=>createRun(0,'artificer',{daily:'20260314'})},
    {name:'custom',run:()=>createCustomRun({seed:3127,hero:'chronoblade',mutators:['opening-forge','wild-tiles']})},
    {name:'Ascension 10',run:()=>createRun(17,'vanguard',{ascension:10})},
  ])('shows the same opponent after saving, reloading and entering every $name boss room',({run:makeRun})=>{
    for(const act of [1,2,3,4]){
      const run=makeRun(),door=atBossDoor(run,act),boss=actBoss(run);
      const restored=deserializeRun(serializeRun(run))!;
      expect(actBoss(restored)).toBe(boss);
      expect(enterRoom(restored,door)).toBe(true);
      expect(restored.combat!.units.find(u=>u.boss)?.templateId).toBe(boss.id);
    }
  });
  it('keys tower bosses to the actual cycle and chapter, independent of room count',()=>{
    for(const act of [1,2,3]){
      const found=new Set<string>();
      for(let cycle=1;cycle<=8;cycle++){
        const run=createRun(12),door=atBossDoor(run,act,cycle),boss=actBoss(run);
        found.add(boss.id);run.tower!.rooms+=23;
        expect(actBoss(run)).toBe(boss);expect(enterRoom(run,door)).toBe(true);
        expect(run.combat!.units.find(u=>u.boss)?.templateId).toBe(boss.id);
      }
      expect(found.size).toBe(2);
    }
  });
  it('keeps the live boss and combat state of a legacy save even when the seed predicts its alternate',()=>{
    const run=createRun(25),door=atBossDoor(run,2),expected=actBoss(run);
    const old=enemyPool(2,'boss').find(def=>def!==expected)!;
    enterRoom(run,door);
    run.combat=createCombat(5,{enemies:[makeEnemy(old,{x:3,y:1})]});
    const restored=deserializeRun(serializeRun(run))!,snapshot=serializeRun(restored);
    expect(actBoss(restored)).toBe(old);
    expect(serializeRun(restored)).toBe(snapshot);
  });
  it('preserves the encounter RNG, escort identities and terrain when fixing a chapter boss',()=>{
    for(let seed=1;seed<=12;seed++) for(const act of [1,2,3,4]){
      const old=new PRNG(seed),encounter=createEncounter(old,act,11,'boss');
      for(const boss of enemyPool(act,'boss')){
        const same=new PRNG(seed),fixed=createEncounter(same,act,11,'boss',boss);
        expect(fixed.enemies[0].templateId).toBe(boss.id);
        expect(fixed.enemies.slice(1)).toEqual(encounter.enemies.slice(1));
        expect(fixed.tiles).toEqual(encounter.tiles);
        expect(same.nextU32()).toBe(old.clone().nextU32());
      }
    }
  });
});
