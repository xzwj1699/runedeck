import { describe, expect, it } from 'vitest';
import { applyCombatInput, type CombatInput } from '../combat/input';
import { createCombat, type CombatState } from '../combat/state';
import { createPuzzleBattle } from '../puzzles/catalog';
import { solvePuzzle } from '../puzzles/solver';
import { encodeShareCode } from '../shareCode';
import { MAX_ACTIONS, MAX_CODE_LENGTH } from './format';
import { appendReplay, createReplay, exportReplay, frameAt, importReplay, replayMatches, type BattleReplay } from './recording';

const copy=<T>(v:T):T=>JSON.parse(JSON.stringify(v));
const code=(value:unknown)=>encodeShareCode('RR1:',JSON.stringify(value));
function commit(record:BattleReplay,battle:CombatState,input:CombatInput):void {
  expect(applyCombatInput(battle,input)).toBe(true);
  expect(appendReplay(record,input,battle)).toBe(true);
}
function duel(id:string) {
  const battle=createPuzzleBattle(id),replay=createReplay(battle,1);
  const states=[copy(battle)];
  for(const action of solvePuzzle(id)!) {
    commit(replay,battle,action);
    states.push(copy(battle));
  }
  return {replay,battle,states};
}

describe('portable battle recordings',()=>{
  it.each(['p02','p05','p11','p19','p20'])('replays every independently committed frame and exact log for %s',id=>{
    const {replay,battle,states}=duel(id);
    const portable=exportReplay(replay);
    expect(portable).toMatch(/^RR1:[a-zA-Z0-9_-]+$/);
    const imported=importReplay(' '+portable+'\n')!;
    expect(imported).toEqual(replay);
    expect(exportReplay(imported)).toBe(portable);
    expect(imported.final.outcome).toBe('victory');
    expect(imported.checks).toHaveLength(imported.actions.length+1);
    for(const cursor of [...states.keys(),0,Math.floor(states.length/2),states.length-1]) {
      expect(frameAt(imported,cursor)).toEqual(states[cursor]);
    }
    expect(replayMatches(imported,battle)).toBe(true);
    if(id==='p02') expect(battle.log.some(e=>e.kind==='free-step')).toBe(true);
    if(id==='p05') expect(battle.log.some(e=>e.kind==='reaction' && e.detail==='MELT')).toBe(true);
    if(id==='p11') expect(battle.log.filter(e=>e.kind==='afterimage' && e.detail==='strike')).toHaveLength(2);
    if(id==='p19') {
      expect(battle.units.filter(u=>u.kind==='construct').length).toBeGreaterThan(1);
      expect(battle.log.some(e=>e.detail==='overclock')).toBe(true);
    }
    if(id==='p20') {
      expect(battle.log.some(e=>e.kind==='resonance' && e.detail==='blink-blade')).toBe(true);
      expect(battle.log.some(e=>e.kind==='afterimage' && e.detail==='rewind')).toBe(true);
    }
  });

  it('can begin mid-fight, persist during an active turn, then resume through a seeded discard shuffle',()=>{
    const battle=createCombat(924);
    expect(applyCombatInput(battle,{kind:'end'})).toBe(true);
    const opening=copy(battle),record=createReplay(battle,2);
    expect(record.initial.turn).toBe(2);
    expect(record.initial.log.length).toBeGreaterThan(1);
    commit(record,battle,{kind:'end'});
    expect(battle.rng).not.toBe(opening.rng);
    expect(record.final.outcome).toBe('active');
    const recovered=importReplay(exportReplay(record))!;
    const resumed=frameAt(recovered,1);
    expect(replayMatches(recovered,resumed)).toBe(true);
    commit(record,battle,{kind:'end'});
    commit(recovered,resumed,{kind:'end'});
    expect(recovered).toEqual(record);
    expect(resumed).toEqual(battle);
    expect(frameAt(recovered,0)).toEqual(opening);
  });

  it('keeps UI state, input objects and frames independent, including nested cards, units and old events',()=>{
    const battle=createPuzzleBattle('p02'),record=createReplay(battle,1);
    const original=copy(record.initial);
    const first=solvePuzzle('p02')![0];
    commit(record,battle,first);
    const expected=copy(battle);
    if(first.kind!=='end') first.pos.x=0;
    const frame=frameAt(record,1);
    frame.hand[0].name.zh='改';frame.units[0].name.en='Changed';frame.log[0].detail='changed';
    expect(frameAt(record,1)).toEqual(expected);
    expect(record.initial).toEqual(original);
    expect(record.actions[0]).not.toEqual(first);
    const open=frameAt(record,0);
    open.hand[0].effects[0].amount=999;open.tiles.fill('FIRE');
    expect(frameAt(record,0)).toEqual(original);
  });

  it('matches exactly the state on disk independent of JSON object property order',()=>{
    const {replay,battle}=duel('p05');
    const reordered=Object.fromEntries(Object.entries(battle).reverse()) as CombatState;
    expect(replayMatches(replay,reordered)).toBe(true);
    const stale=copy(battle);
    stale.rng^=1;
    expect(replayMatches(replay,stale)).toBe(false);
    stale.rng=battle.rng;stale.log[0]={...stale.log[0],detail:'another combat'};
    expect(replayMatches(replay,stale)).toBe(false);
  });

  it('rejects mismatched resolution atomically and resumes with the correct legal action',()=>{
    const battle=createPuzzleBattle('p02'),record=createReplay(battle,1),before=exportReplay(record);
    const [step,attack]=solvePuzzle('p02')!;
    expect(appendReplay(record,attack,battle)).toBe(false);
    expect(appendReplay(record,step,battle)).toBe(false);
    expect(exportReplay(record)).toBe(before);
    expect(applyCombatInput(battle,step)).toBe(true);
    const wrong=copy(battle);wrong.log.pop();
    expect(appendReplay(record,step,wrong)).toBe(false);
    expect(appendReplay(record,step,battle)).toBe(true);
    commit(record,battle,attack);
    const complete=exportReplay(record);
    expect(appendReplay(record,{kind:'end'},battle)).toBe(false);
    expect(exportReplay(record)).toBe(complete);
    expect(()=>frameAt(record,-1)).toThrow(RangeError);
    expect(()=>frameAt(record,.5)).toThrow(RangeError);
    expect(()=>frameAt(record,record.actions.length+1)).toThrow(RangeError);
  });

  it('records a genuine defeat through the same end-turn operation',()=>{
    const battle=createCombat(521);
    battle.units[0].hp=1;battle.units[0].status={poison:5};
    const record=createReplay(battle,3);
    for(let i=0;i<3 && battle.outcome==='active';i++) commit(record,battle,{kind:'end'});
    expect(battle.outcome).toBe('defeat');
    const imported=importReplay(exportReplay(record))!;
    expect(frameAt(imported,imported.actions.length)).toEqual(battle);
  });
});

describe('RR1 validation and integrity',()=>{
  it('rejects altered openings, policy versions, order, receipts, RNG, turn or outcome',()=>{
    const {replay}=duel('p02');
    const initial=copy(replay.initial);initial.rng++;
    const altered:unknown[]=[
      {...replay,version:2},{...replay,rules:'other-rules'},{...replay,act:4},{...replay,act:0},
      {...replay,initial},{...replay,actions:[...replay.actions].reverse()},
      {...replay,checks:replay.checks.slice(1)}, {...replay,checks:replay.checks.map(()=> '0000000000000000')},
      {...replay,actions:[...replay.actions,{kind:'end'}],checks:[...replay.checks,replay.checks.at(-1)]},
      {...replay,final:{...replay.final,turn:12}}, {...replay,final:{...replay.final,outcome:'defeat'}},
      {...replay,final:{...replay.final,digest:replay.checks[0]}},{...replay,unknown:'field'},
    ];
    for(const item of altered) expect(importReplay(code(item))).toBeUndefined();
  });

  it('requires a legal slot, matching card, in-bounds target and exact input kind',()=>{
    const {replay}=duel('p01');
    const [original]=replay.actions;
    if(original.kind!=='play') throw new Error('Expected a player cast');
    for(const invalid of [{...original,index:1},{...original,index:12},{...original,cardId:'stale'},
      {...original,pos:{x:9,y:0}},{...original,pos:{x:1.1,y:0}},{...original,pos:{x:2,y:1,z:0}},
      {kind:'teleport',pos:original.pos},{kind:'end',cheat:true},null])
      expect(importReplay(code({...replay,actions:[invalid]}))).toBeUndefined();
  });

  it('validates portable board shape and required runtime fields before invoking any resolver',()=>{
    const {replay}=duel('p01');
    for(const invalid of [
      {...replay.initial,freeSteps:undefined},{...replay.initial,outcome:'victory'},
      {...replay.initial,echoTurn:-1},{...replay.initial,rng:0},{...replay.initial,turn:0},
      {...replay.initial,tiles:[]},{...replay.initial,units:[]},{...replay.initial,bonusGold:'broken'},
      {...replay.initial,hand:[{...replay.initial.hand[0],effects:[{kind:'PUSH',amount:1,domino:'yes'}]}]},
      {...replay.initial,units:[...replay.initial.units,replay.initial.units[1]]},
      {...replay.initial,hand:Array(10).fill(replay.initial.hand[0])},
      {...replay.initial,log:[{kind:'fabricated'}]},
      {...replay.initial,afterimages:[{x:0,y:1},{x:0,y:1}]},
    ]) expect(importReplay(code({...replay,initial:invalid}))).toBeUndefined();
    expect(()=>createReplay(replay.initial,5)).toThrow(RangeError);
  });

  it('rejects changes to the wire format even when the decoded JSON bytes would otherwise be identical',()=>{
    const {replay}=duel('p02');
    let json=JSON.stringify(replay),genuine=encodeShareCode('RR1:',json);
    while(genuine.length%4===0) {json+=' ';genuine=encodeShareCode('RR1:',json);}
    const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const alias=genuine.slice(0,-1)+letters[letters.indexOf(genuine.at(-1)!)+1];
    expect(importReplay(genuine)).toBeDefined();
    expect(importReplay(alias)).toBeUndefined();
  });

  it('keeps its validated in-memory cursor isolated from replaced wire receipts or a changed opening',()=>{
    const battle=createPuzzleBattle('p02'),first=solvePuzzle('p02')![0];
    const replay=createReplay(battle,1);
    commit(replay,battle,first);
    expect(frameAt(replay,0).turn).toBe(1);
    replay.initial={...replay.initial,rng:replay.initial.rng+1};
    expect(replayMatches(replay,battle)).toBe(false);
    expect(()=>frameAt(replay,0)).toThrow();
  });

  it('rejects malformed UTF-8, noncanonical Base64url, excessive depth and oversized action counts',()=>{
    const {replay}=duel('p01');
    let nested:unknown=null;
    for(let i=0;i<40;i++) nested=[nested];
    for(const item of ['','RR1:_w','RR1:A','RD1:YWJj','RR1:==','RR1:YR','RR1:'+ 'A'.repeat(MAX_CODE_LENGTH),
      code({...replay,initial:{...replay.initial,extra:nested}}),code({...replay,actions:Array(MAX_ACTIONS+1).fill({kind:'end'})}),
      code(JSON.parse('{"__proto__":{"unsafe":true}}'))])
      expect(importReplay(item)).toBeUndefined();
  });
});
