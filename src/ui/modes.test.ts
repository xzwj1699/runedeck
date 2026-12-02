import { expect,it } from 'vitest';
import { puzzles } from '../engine/puzzles/catalog';
import { commitPuzzle,readPuzzle,startPuzzle,writePuzzle } from '../engine/puzzles/session';
import { solvePuzzle } from '../engine/puzzles/solver';
import { createProfile,recordPuzzleWin } from '../engine/meta/profile';
import { createRun,enterRoom,enterTower,retireTower } from '../engine/run/runState';
import { codexView } from './codexView';
import { defaultChoice } from './forgeView';
import { puzzleLibrary,puzzleRoom } from './puzzleView';
import { roomView } from './shopEventView';
import { towerEntry,towerStatus } from './towerView';
import { titleView } from './titleView';

it('lists twenty native puzzle buttons and resumes an active attempt independently of an expedition',()=>{
  const profile=createProfile(),saved=startPuzzle('p01');
  for(const lang of ['zh','en'] as const) {
    const title=titleView(lang,createRun(6));
    expect(title).toContain('data-continue');
    expect(title).toContain('data-puzzles');
    expect(title.indexOf('data-puzzles')).toBeGreaterThan(title.indexOf('data-seed'));
    const view=puzzleLibrary(profile,saved,lang);
    expect(view.match(/data-puzzle="/g)).toHaveLength(20);
    expect(view).toContain('data-puzzle-resume');
    expect(view).toContain(lang==='zh'?'已破解 0 / 20':'Solved 0 / 20');
    for(const p of puzzles) expect(view).toContain(p.name[lang]);
  }
});

it('keeps the real hand, board, step controls, objective, hints and action counter inside each challenge',()=>{
  for(const puzzle of puzzles) {
    const attempt=startPuzzle(puzzle.id);
    const html=puzzleRoom(attempt,createProfile(),'zh');
    expect(html.match(/data-cell="/g)).toHaveLength(15);
    expect(html.match(/data-card="/g)).toHaveLength(attempt.state.hand.length);
    expect(html).toContain('data-step-direction="down"');
    expect(html).toContain(puzzle.hint.zh);
    expect(html).toContain('结束回合都计一次行动');
    expect(html).toContain('data-puzzle-count="0"');
    expect(html).not.toContain('data-puzzle-next');
  }
});

it('allows retry after a real failure and shows the next level and local best only on success',()=>{
  const failed=startPuzzle('p01'),profile=createProfile();
  expect(commitPuzzle(failed,{kind:'end'})).toBe(true);
  expect(readPuzzle(writePuzzle(failed))?.awaitingResult).toBe(true);
  expect(puzzleRoom(failed,profile,'en')).toContain('class="grid"');
  delete failed.awaitingResult;
  const failure=puzzleRoom(failed,profile,'en');
  expect(failure).toContain('data-puzzle-result="failed"');
  expect(failure).toContain('data-puzzle-retry');
  expect(failure).not.toContain('data-puzzle-next');
  const won=startPuzzle('p01'),solution=solvePuzzle('p01')!;
  for(const action of solution) expect(commitPuzzle(won,action)).toBe(true);
  expect(recordPuzzleWin(profile,won)).toBe(true);
  expect(readPuzzle(writePuzzle(won))?.awaitingResult).toBe(true);
  delete won.awaitingResult;
  expect(readPuzzle(writePuzzle(won))?.awaitingResult).toBeUndefined();
  const success=puzzleRoom(won,profile,'en');
  expect(success).toContain('data-puzzle-result="won"');
  expect(success).toContain('data-puzzle-next="p02"');
  expect(success).toContain('data-puzzle-count="'+solution.length+'"');
  expect(puzzleLibrary(profile,won,'zh')).toContain('已破解 1 / 20');
  expect(puzzleLibrary(profile,won,'zh')).not.toContain('data-puzzle-resume');
});

it.each([3,4])('gives both chapter %d endings an explicit option to start the tower',act=>{
  const run=createRun(91);
  expect(towerEntry(run,'zh')).toBe('');
  run.phase='victory';run.act=act;
  for(const lang of ['zh','en'] as const) {
    const view=roomView(run,lang,defaultChoice());
    expect(view).toContain('data-tower-enter');
    expect(view).toContain('data-home');
  }
  expect(enterTower(run)).toBe(true);
  expect(towerStatus(run,'en')).toContain('Floor 1 · Cycle 1 · Act 1');
  expect(towerStatus(run,'en')).toContain('Enemy HP +30%');
  expect(towerStatus(run,'zh')).toContain('力量 +2');
  expect(towerStatus(run,'en')).toContain('data-tower-retire');
  expect(enterRoom(run,run.map[0].id)).toBe(true);
  expect(towerStatus(run,'zh')).not.toContain('data-tower-retire');
});

it('distinguishes retiring and losing from normal victories and lists tower and puzzle personal bests together',()=>{
  const run=createRun(17);run.phase='victory';run.act=3;enterTower(run);
  run.tower!.cycle=2;run.tower!.rooms=37;
  expect(towerStatus(run,'en')).toContain('Enemy HP +60%');
  expect(retireTower(run)).toBe(true);
  expect(roomView(run,'zh',defaultChoice())).toContain('星塔退隐');
  expect(roomView(run,'en',defaultChoice())).not.toContain('data-tower-enter');
  run.phase='defeat';delete run.tower!.retired;
  expect(roomView(run,'en',defaultChoice())).toContain('Tower run ended');
  const profile=createProfile();profile.towerBest={cycle:2,act:1,rooms:37};profile.puzzleBests.p01=2;
  const journal=codexView(profile,'en','modes');
  expect(journal).toContain('data-tower-best');
  expect(journal).toContain('cycle 2, act 1, 37 rooms');
  expect(journal).toContain('data-puzzle-best="p01"');
  expect(journal).toContain('Best · 2 actions');
  expect(journal).toContain('1 / 20');
});
