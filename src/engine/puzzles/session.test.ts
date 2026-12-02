import { describe,expect,it } from 'vitest';
import { isCombatInput, type CombatInput } from '../combat/input';
import { createProfile, readProfile, recordPuzzleWin, writeProfile } from '../meta/profile';
import { commitPuzzle,puzzleResult,readPuzzle,startPuzzle,writePuzzle } from './session';
import { solvePuzzle } from './solver';

describe('independent single-turn saves',()=>{
  it('restores the exact intermediate and completed boards solely from legal inputs',()=>{
    const route=solvePuzzle('p20')!, attempt=startPuzzle('p20'), profile=createProfile();
    expect(route.length).toBeGreaterThan(2);
    for (const input of route) {
      expect(recordPuzzleWin(profile,attempt)).toBe(false);
      expect(commitPuzzle(attempt,input)).toBe(true);
      const raw=writePuzzle(attempt);
      expect(JSON.parse(raw)).not.toHaveProperty('state');
      expect(readPuzzle(raw)).toEqual(attempt);
    }
    expect(puzzleResult(attempt)).toBe('won');
    expect(recordPuzzleWin(profile,attempt)).toBe(true);
    expect(recordPuzzleWin(profile,attempt)).toBe(false);
    expect(profile.puzzleBests).toEqual({p20:route.length});
    expect(commitPuzzle(attempt,{kind:'end'})).toBe(false);
    expect(readProfile(writeProfile(profile))).toEqual(profile);
  });

  it('replaces a longer genuine solution with a shorter one and preserves it on a later retry',()=>{
    const profile=createProfile();
    const finish=(guardFirst:boolean)=>{
      const attempt=startPuzzle('p01');
      if(guardFirst) expect(commitPuzzle(attempt,{kind:'play',index:1,cardId:'guard',pos:{x:1,y:1}})).toBe(true);
      expect(commitPuzzle(attempt,{kind:'play',index:0,cardId:'strike',pos:{x:2,y:1}})).toBe(true);
      return recordPuzzleWin(profile,attempt);
    };
    expect(finish(true)).toBe(true);expect(profile.puzzleBests.p01).toBe(2);
    expect(finish(false)).toBe(true);expect(profile.puzzleBests.p01).toBe(1);
    expect(finish(true)).toBe(false);expect(profile.puzzleBests.p01).toBe(1);
    expect(profile.history).toEqual([]);
  });

  it('closes a missed first turn, resumes failure, and retries without carrying damage or actions',()=>{
    const attempt=startPuzzle('p01');
    expect(commitPuzzle(attempt,{kind:'end'})).toBe(true);
    expect(puzzleResult(attempt)).toBe('failed');
    expect(commitPuzzle(attempt,{kind:'end'})).toBe(false);
    expect(readPuzzle(writePuzzle(attempt))).toEqual(attempt);
    expect(recordPuzzleWin(createProfile(),attempt)).toBe(false);
    const fresh=startPuzzle('p01');
    expect(puzzleResult(fresh)).toBe('active');
    expect(fresh.actions).toEqual([]);
  });

  it('rejects a stale card ID, impossible move, invalid position and trailing input after a win',()=>{
    const attempt=startPuzzle('p01');
    const input:CombatInput={kind:'play',cardId:'incorrect',index:0,pos:{x:0,y:0}};
    expect(commitPuzzle(attempt,input)).toBe(false);
    expect(attempt.actions).toEqual([]);
    const route=solvePuzzle('p01')!;
    for (const actions of [[input],[{kind:'step',pos:{x:0,y:9}}],[...route,{kind:'end'}]]) {
      expect(readPuzzle(JSON.stringify({version:1,id:'p01',actions}))).toBeUndefined();
    }
    for(const raw of ['', '{"version":2}', '{"version":1,"id":"p21","actions":[]}']) expect(readPuzzle(raw)).toBeUndefined();
    for(const invalid of [null,[],{kind:'skip'},{kind:'step',pos:{x:1.2,y:0}},{kind:'play',pos:{x:0,y:0},index:-1,cardId:'x'}]) {
      expect(isCombatInput(invalid)).toBe(false);
    }
  });

  it('migrates existing journals and rejects impossible mode records',()=>{
    const original=createProfile();
    original.ascension.chronoblade=9;
    const {puzzleBests:_p,towerBest:_t,...legacy}=original;
    expect(readProfile(JSON.stringify(legacy))).toEqual(original);
    for(const invalid of [{puzzleBests:{p21:1}},{puzzleBests:{p01:-1}},{towerBest:{cycle:1,act:4,rooms:1}}]){
      expect(readProfile(JSON.stringify({...original,...invalid}))).toEqual(createProfile());
    }
  });
});
