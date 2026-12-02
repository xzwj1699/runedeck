import { describe,expect,it } from 'vitest';
import type { Intent, Unit } from '../types';
import { applyCombatInput } from './input';
import { createCombat, getHero } from './state';
import type { TurnFrame } from './turnSequence';

const name={zh:'守卫',en:'Guard'};
const intent=(kind:Intent['kind'],amount:number,direction:Intent['direction']='left'):Intent=>
  ({kind,amount,direction,name,range:5});
function foe(id:string,x:number,plan:Intent,hp=20):Unit {
  return {id,templateId:'sample-'+id,kind:'enemy',name,pos:{x,y:1},hp,maxHp:hp,block:0,intent:plan};
}
function battle(enemies:Unit[]){
  const state=createCombat(399,{enemies});
  for(const e of enemies) state.units.find(u=>u.id===e.id)!.intent={...e.intent!};
  return state;
}
function observe(s:ReturnType<typeof battle>){
  const start=s.log.length,frames:TurnFrame[]=[];
  expect(applyCombatInput(s,{kind:'end'},f=>frames.push(f))).toBe(true);
  expect(frames.flatMap(f=>f.state.log.slice(f.start))).toEqual(s.log.slice(start));
  expect(frames.at(-1)?.state).toEqual(s);
  return frames;
}
describe('real end-turn presentation checkpoints',()=>{
  it('captures the executable ray, intermediate HP and friendly interception in order without changing the canonical result',()=>{
    const enemies=[foe('ray',4,intent('line',7)),foe('guard',2,intent('guard',5))];
    const live=battle(enemies),headless=battle(enemies);
    const frames=observe(live);
    expect(applyCombatInput(headless,{kind:'end'})).toBe(true);
    expect(JSON.stringify(live)).toBe(JSON.stringify(headless));
    expect(frames.map(f=>f.actor?.id??f.stage)).toEqual(['closing','ray','guard','opening']);
    expect(frames[1].actor?.targets).toEqual([{x:3,y:1},{x:2,y:1}]);
    expect(frames.map(f=>f.state.units.find(u=>u.id==='guard')!.block)).toEqual([0,0,5,5]);
    expect(frames.map(f=>f.state.units.find(u=>u.id==='guard')!.hp)).toEqual([20,13,13,13]);
    expect(getHero(live).hp).toBe(getHero(headless).maxHp);
    const last=live.units[1].pos.x;
    frames[1].state.units[1].pos.x=0;
    expect(live.units[1].pos.x).toBe(last);
    expect(frames[2].state.units[1].pos.x).toBe(last);
  });
  it('omits dead enemies, preserves a charge path and ends on the exact lethal enemy',()=>{
    const s=battle([foe('first',4,intent('line',16)),foe('middle',3,intent('guard',3),2),
      foe('charger',0,intent('charge',7,'right'))]);
    getHero(s).hp=2;
    const frames=observe(s);
    expect(frames.map(f=>f.actor?.id??f.stage)).toEqual(['closing','first','charger']);
    expect(frames.at(-1)?.state.outcome).toBe('defeat');
    expect(frames[1].state.outcome).toBe('active');
    expect(frames[1].state.log.slice(frames[1].start)).toEqual(expect.arrayContaining([expect.objectContaining({kind:'death',unitId:'middle'})]));
  });
  it('records construct lethals before enemy actions and never manufactures a next turn',()=>{
    const s=battle([foe('wounded',4,intent('line',5),3)]);
    s.units.push({id:'gun',kind:'construct',templateId:'turret',name,pos:{x:2,y:1},hp:12,maxHp:12,block:0});
    const frames=observe(s);
    expect(frames.map(f=>f.stage)).toEqual(['closing']);
    expect(s.outcome).toBe('victory');
    expect(s.turn).toBe(1);
    const observed:TurnFrame[]=[];
    expect(applyCombatInput(s,{kind:'end'},f=>observed.push(f))).toBe(false);
    expect(observed).toHaveLength(0);
  });
  it('reports a true charge, terrain and a fresh hand in separate frames',()=>{
    const s=battle([foe('charger',4,intent('charge',5))]);
    const frames=observe(s),enemy=frames[1],opening=frames[2];
    expect(enemy.state.log.slice(enemy.start).filter(e=>e.kind==='move').map(e=>e.to)).toEqual([{x:3,y:1},{x:2,y:1}]);
    expect(enemy.state.hand).toHaveLength(0);
    expect(opening.stage).toBe('opening');
    expect(opening.state.hand.length).toBeGreaterThan(0);
    expect(opening.state.turn).toBe(enemy.state.turn+1);
  });
});
