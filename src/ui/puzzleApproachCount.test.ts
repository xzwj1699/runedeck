import { describe,expect,it } from 'vitest';
import type { CombatInput } from '../engine/combat/input';
import { createProfile,readProfile,recordPuzzleWin,writeProfile } from '../engine/meta/profile';
import { commitPuzzle,puzzleActionCount,puzzleResult,readPuzzle,startPuzzle,writePuzzle } from '../engine/puzzles/session';
import { defaultWorkshop,verifyWorkshop } from '../engine/puzzles/workshop';
import { restoreWorkshopAttempt } from '../engine/puzzles/workshopCode';
import { puzzleRoom } from './puzzleView';
import { workshopView } from './workshopView';

describe('puzzle scores after undoing an approach',()=>{
  it('keeps both inputs on disk, restores the undo and records the genuine two-action wall solution',()=>{
    const opening=startPuzzle('p02'),attempt=startPuzzle('p02'),profile=createProfile();
    const approach:CombatInput={kind:'approach',index:0,cardId:'shove',pos:{x:3,y:1}},undo:CombatInput={kind:'undo-approach'};
    expect(commitPuzzle(attempt,approach)).toBe(true);
    expect(puzzleActionCount(attempt)).toBe(1);
    const restored=readPuzzle(writePuzzle(attempt))!;
    expect(commitPuzzle(restored,undo)).toBe(true);
    expect(restored.state).toEqual(opening.state);
    expect(commitPuzzle(restored,undo)).toBe(false);
    expect(puzzleActionCount(restored)).toBe(0);
    expect(puzzleRoom(restored,profile,'en')).toContain('data-puzzle-count="0"');

    const hit:CombatInput={kind:'play',index:0,cardId:'shove',pos:{x:4,y:1}};
    expect(commitPuzzle(restored,approach)).toBe(true);
    expect(commitPuzzle(restored,hit)).toBe(true);
    const final=readPuzzle(writePuzzle(restored))!;
    expect(final).toEqual(restored);
    expect(final.actions).toEqual([approach,undo,approach,hit]);
    expect(puzzleResult(final)).toBe('won');
    expect(puzzleActionCount(final)).toBe(2);
    profile.puzzleBests.p02=3;
    expect(recordPuzzleWin(profile,final)).toBe(true);
    expect(recordPuzzleWin(profile,final)).toBe(false);
    expect(readProfile(writeProfile(profile)).puzzleBests).toEqual({p02:2});
    delete final.awaitingResult;
    expect(puzzleRoom(final,profile,'zh')).toContain('最佳 2 次行动');
    expect(puzzleRoom(final,profile,'en')).toContain('data-puzzle-count="2"');
  });

  it('shows the net count in the workshop on play, after undo, on reload and on completion',()=>{
    const design=defaultWorkshop(),result=verifyWorkshop(design);
    expect(result.status).toBe('solved');
    const attempt=restoreWorkshopAttempt(design,[])!;
    const approach:CombatInput={kind:'approach',index:0,cardId:'strike',pos:{x:2,y:1}};
    expect(commitPuzzle(attempt,approach)).toBe(true);
    const state={design,attempt,result,status:result.status,depth:0,code:''};
    expect(workshopView(state,0,'raider','strike','en')).toContain('<b>1 action</b>');
    expect(commitPuzzle(attempt,{kind:'undo-approach'})).toBe(true);
    expect(workshopView(state,0,'raider','strike','zh')).toContain('0 次行动');
    const restored=restoreWorkshopAttempt(design,attempt.actions)!;
    expect(restored).toEqual(attempt);
    expect(commitPuzzle(restored,{kind:'step',pos:{x:2,y:1}})).toBe(true);
    expect(commitPuzzle(restored,{kind:'play',index:0,cardId:'strike',pos:{x:3,y:1}})).toBe(true);
    const final=restoreWorkshopAttempt(design,restored.actions)!;
    expect(final.actions).toHaveLength(4);
    expect(workshopView({...state,attempt:final},0,'raider','strike','en')).toContain('Actions taken 2 · Shortest solution 2');
  });
});
