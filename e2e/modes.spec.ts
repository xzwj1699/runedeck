import { continueBattle } from './combatInput';
import { test,expect } from './fixtures';
import { activate,submitCombatInput } from './combatInput';
import { savedRun, restore } from './runHelpers';
import { solvePuzzle } from '../src/engine/puzzles/solver';
import { readPuzzle } from '../src/engine/puzzles/session';
import { readProfile } from '../src/engine/meta/profile';
import { applyBotAction,nextBotAction } from '../src/engine/ai/bot';
import { createRun,type RunState } from '../src/engine/run/runState';
import { shareRun } from '../src/engine/run/serialization';

test('大师残局独立续玩、重试与图鉴最佳行动数',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  await restore(page,shareRun(createRun(74,'artificer')));
  const original=await savedRun(page);
  await activate(page.locator('[data-home]'),touch);
  await activate(page.locator('[data-puzzles]'),touch);
  await expect(page.locator('[data-puzzle]')).toHaveCount(20);
  for(const id of ['p01','p20']) {
    await activate(page.locator('[data-puzzle="'+id+'"]'),touch);
    await expect(page.locator('main')).toHaveAttribute('data-screen','puzzle');
    const route=solvePuzzle(id)!;
    if(id==='p01'){
      await submitCombatInput(page,{kind:'end'},touch);
      await expect(page.locator('[data-battle-result]')).toBeVisible();
      await page.reload();
      await continueBattle(page,touch);
      await expect(page.locator('[data-puzzle-result="failed"]')).toBeVisible();
      await activate(page.locator('[data-puzzle-retry]'),touch);
    }
    for(const [i,input] of route.entries()) {
      await submitCombatInput(page,input,touch);
      if(i===0 && route.length>1) {
        const raw=await page.evaluate(()=>localStorage.getItem('runedeck.puzzle.v1'));
        expect(readPuzzle(raw!)?.actions).toEqual([input]);
        await page.reload();
        await expect(page.locator('main')).toHaveAttribute('data-screen','puzzle');
      }
    }
    await continueBattle(page,touch);
    await expect(page.locator('[data-puzzle-result="won"]')).toBeVisible();
    await activate(page.locator('[data-puzzle-list]'),touch);
  }
  await activate(page.locator('[data-open-codex]'),touch);
  await activate(page.locator('[data-codex-tab="modes"]'),touch);
  await expect(page.locator('[data-puzzle-best="p20"]')).toContainText(String(solvePuzzle('p20')!.length));
  expect((await savedRun(page))).toEqual(original);
  const profile=readProfile(await page.evaluate(()=>localStorage.getItem('runedeck.profile.v1')??''));
  expect(Object.keys(profile.puzzleBests).sort()).toEqual(['p01','p20']);
});

function reach(run:RunState,arrived:(r:RunState)=>boolean):void {
  let plays=0;
  for(let i=0;i<7000;i++){
    if(arrived(run)) return;
    const action=nextBotAction(run,plays);
    if(action.kind==='done' || !applyBotAction(run,action)) break;
    if(action.kind==='play') plays++; else if(action.kind!=='step') plays=0;
  }
  throw new Error('Tower checkpoint unavailable on seed '+run.seed);
}

test('通关自选攀塔，三幕后的升阶保留传奇和遗物，退塔统计可重读',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  const run=createRun(2654393344,'elementalist');
  reach(run,r=>r.phase==='victory');
  expect(run.deck.some(c=>c.mythic)).toBe(true);
  await page.goto('/');await restore(page,shareRun(run));
  await activate(page.locator('[data-tower-enter]'),touch);
  const entry=await savedRun(page);
  expect(entry.deck).toEqual(run.deck);expect(entry.relics).toEqual(run.relics);
  await expect(page.locator('[data-tower-status]')).toBeVisible();
  // Enter and clear three tower acts through the normal engine; Chrome collects the third boss reward.
  reach(entry,r=>r.tower?.cycle===1 && r.act===3 && r.phase==='reward' && r.map.some(n=>n.id===r.nodeId&&n.type==='boss'));
  await restore(page,shareRun(entry));
  await activate(page.locator('[data-reward="skip"]'),touch);
  await page.reload();
  const advanced=await savedRun(page);
  expect(advanced.tower).toMatchObject({cycle:2,rooms:36});expect(advanced.act).toBe(1);
  expect(advanced.deck.some(c=>c.mythic)).toBe(true);
  expect(advanced.relics).toEqual(expect.arrayContaining(entry.relics));
  await activate(page.locator('[data-tower-retire]'),touch);
  expect((await savedRun(page)).tower?.retired).toBe(true);
  await activate(page.locator('[data-open-codex]'),touch);
  await activate(page.locator('[data-codex-tab="modes"]'),touch);
  await expect(page.locator('[data-tower-best]')).toContainText('36');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
});
