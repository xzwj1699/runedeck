import { describe, expect, it } from 'vitest';
import { applyCombatInput, type CombatInput } from '../combat/input';
import { createCombat } from '../combat/state';
import { createPuzzleBattle } from '../puzzles/catalog';
import { encodeShareCode } from '../shareCode';
import { LEGACY_RULES, REPLAY_RULES } from './format';
import { appendReplay, createReplay, exportReplay, frameAt, importReplay, replayMatches, type BattleReplay } from './recording';

const code=(v:unknown)=>encodeShareCode('RR1:',JSON.stringify(v));
const copy=<T>(v:T):T=>JSON.parse(JSON.stringify(v));

/** These receipts were generated with the released M19 engine before checkpoints existed. */
function legacy():BattleReplay {
  const initial=createCombat(924);
  delete initial.turnStart;
  return {version:1,rules:LEGACY_RULES,act:2,initial,
    actions:[{kind:'end'},{kind:'step',pos:{x:1,y:0}},{kind:'end'}],
    checks:['61a32b557c6f2b02','8c373fe81bde0906','f6c1e54f6d7fcf63','95574bd9b2dd2cf6'],
    final:{turn:3,outcome:'active',digest:'41acf1415dd864e9'}};
}

describe('RR1 reset frames and legacy receipts',()=>{
  it('retains the abandoned inputs, rewinds the combat log, and verifies each independently replayed frame',()=>{
    const state=createPuzzleBattle('p02'),record=createReplay(state,1);
    const frames=[copy(state)];
    const step:CombatInput={kind:'step',pos:{x:3,y:1}};
    const commands:CombatInput[]=[step,{kind:'reset'},step,{kind:'play',index:0,cardId:'shove',pos:{x:4,y:1}}];
    for(const command of commands) {
      expect(applyCombatInput(state,command)).toBe(true);
      expect(appendReplay(record,command,state)).toBe(true);
      frames.push(copy(state));
    }
    expect(frames[2].log).toEqual(frames[0].log);
    expect(frames[2].log.length).toBeLessThan(frames[1].log.length);
    expect(frames[2].turnResetUsed).toBe(true);
    expect(record.actions).toEqual(commands);
    expect(record.final.outcome).toBe('victory');
    const imported=importReplay(exportReplay(record))!;
    expect(imported.checks).toEqual(record.checks);
    for (const [cursor,expected] of frames.entries()) expect(frameAt(imported,cursor)).toEqual(expected);
    const altered=copy(record);
    altered.actions.splice(1,1); altered.checks.splice(2,1);
    expect(importReplay(code(altered))).toBeUndefined();
  });

  it('protects the pending opening and spent flag in modern draft fingerprints',()=>{
    const state=createCombat(924),record=createReplay(state,1);
    state.turnStart!.position.rng++;
    expect(replayMatches(record,state)).toBe(false);
    expect(importReplay(code({...record,initial:state}))).toBeUndefined();
    const valid=frameAt(record,0);
    expect(applyCombatInput(valid,{kind:'reset'})).toBe(true);
    expect(appendReplay(record,{kind:'reset'},valid)).toBe(true);
    expect(appendReplay(record,{kind:'reset'},valid)).toBe(false);
    expect(importReplay(code({...record,actions:[{kind:'reset',pos:{x:0,y:1}}]}))).toBeUndefined();
    delete valid.turnResetUsed;
    expect(replayMatches(record,valid)).toBe(false);
  });

  it('imports original M19 checks unchanged down to its pre-checkpoint frames and export bytes',()=>{
    const old=legacy(),portable=exportReplay(old),record=importReplay(portable)!;
    expect(record).toEqual(old);
    expect(exportReplay(record)).toBe(portable);
    const live=copy(old.initial);
    for(const action of old.actions) expect(applyCombatInput(live,action)).toBe(true);
    expect(replayMatches(record,live)).toBe(true);
    delete live.turnStart;
    expect(frameAt(record,3)).toEqual(live);
    expect(importReplay(code({...old,rules:REPLAY_RULES}))).toBeUndefined();
    expect(importReplay(code({...old,initial:createCombat(924)}))).toBeUndefined();
    expect(importReplay(code({...old,actions:[{kind:'reset'},...old.actions.slice(1)]}))).toBeUndefined();
  });

  it('adopts a reset in a restored single-turn M19 puzzle draft without a later end-turn marker',()=>{
    const live=createPuzzleBattle('p02'),initial=copy(live);
    delete initial.turnStart;
    const step:CombatInput={kind:'step',pos:{x:3,y:1}};
    const old:BattleReplay={act:1,version:1,rules:LEGACY_RULES,initial,actions:[step],
      checks:['f03084d81f3009a1','44bcf7e3a01781eb'],final:{turn:1,outcome:'active',digest:'641d6bc929fdb5bd'}};
    const imported=importReplay(exportReplay(old))!;
    expect(applyCombatInput(live,step)).toBe(true);
    expect(replayMatches(imported,live)).toBe(true);
    expect(applyCombatInput(live,{kind:'reset'})).toBe(true);
    expect(appendReplay(imported,{kind:'reset'},live)).toBe(true);
    expect(frameAt(importReplay(exportReplay(imported))!,2)).toEqual(live);
  });

  it('resumes a legacy draft, upgrading the verified history only when a genuinely new reset is adopted',()=>{
    const record=importReplay(exportReplay(legacy()))!,live=frameAt(record,3);
    const end:CombatInput={kind:'end'};
    expect(applyCombatInput(live,end)).toBe(true);
    expect(appendReplay(record,end,live)).toBe(true);
    expect(record.rules).toBe(LEGACY_RULES);
    expect(replayMatches(record,live)).toBe(true);
    const stateBefore=exportReplay(record);
    expect(appendReplay(record,{kind:'reset'},live)).toBe(false);
    expect(exportReplay(record)).toBe(stateBefore);
    expect(applyCombatInput(live,{kind:'reset'})).toBe(true);
    expect(appendReplay(record,{kind:'reset'},live)).toBe(true);
    expect(record.rules).toBe(REPLAY_RULES);
    expect(record.actions).toHaveLength(5);
    const imported=importReplay(exportReplay(record))!;
    expect(frameAt(imported,5)).toEqual(live);
    expect(replayMatches(imported,live)).toBe(true);
  });
});
