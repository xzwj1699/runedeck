import { continueBattle } from './combatInput';
import { flushViewports } from './viewport';
import { expect, observeBrowser, test, type Page } from './fixtures';
import { activate, submitCombatInput } from './combatInput';
import { savedRun } from './runHelpers';
import { chooseCombatAction } from '../src/engine/ai/tactics';
import { applyCombatInput, type CombatInput } from '../src/engine/combat/input';
import type { CombatState } from '../src/engine/combat/state';

function frame(c:CombatState) {
  const pieces=c.units.filter(u=>u.hp>0).map(u=>({at:u.pos.y*5+u.pos.x,id:u.id,hp:u.hp})).sort((a,b)=>a.at-b.at);
  return {pieces,terrain:[...c.tiles],marks:(c.afterimages??[]).map(p=>p.y*5+p.x),energy:c.energy,steps:c.freeSteps};
}
const originalSave=(page:Page)=>page.evaluate(()=>localStorage.getItem('runedeck.run.v1'));

async function checkFrame(page:Page,index:number,expected:ReturnType<typeof frame>) {
  await expect(page.locator('[data-replay-cursor]')).toHaveAttribute('data-replay-cursor',String(index));
  const board=page.locator('[data-replay-board]');
  await expect(board.locator('[data-cell]')).toHaveCount(15);
  const actual=await board.locator('[data-unit][data-hp]').evaluateAll(nodes=>nodes.map(e=>({
    at:Number(e.closest('[data-cell]')!.getAttribute('data-cell')),
    id:e.getAttribute('data-unit'),hp:Number(e.getAttribute('data-hp')),
  })).sort((a,b)=>a.at-b.at));
  expect(actual).toEqual(expected.pieces);
  expect(await board.locator('[data-cell]').evaluateAll(cells=>cells.map(c=>c.getAttribute('data-terrain')))).toEqual(expected.terrain);
  const marks=await board.locator('[data-afterimage-cell]').evaluateAll(cells=>cells
    .sort((a,b)=>Number(a.getAttribute('data-afterimage-cell'))-Number(b.getAttribute('data-afterimage-cell')))
    .map(c=>Number(c.getAttribute('data-cell'))));
  expect(marks).toEqual(expected.marks);
  await expect(page.locator('.replay-readout')).toContainText('能量 '+expected.energy+' · 步移 '+expected.steps);
}

test('影刃真实战斗刷新续录，逐帧和倍速重放，再向空白浏览器分享高光',async({page,browser,baseURL},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  await page.locator('[data-seed]').fill('0');
  await activate(page.locator('[data-new]'),touch);
  await page.locator('label:has([data-hero="chronoblade"])').click();
  await activate(page.locator('[data-start]'),touch);
  await activate(page.locator('[data-node]:enabled'),touch);
  const battle=(await savedRun(page)).combat!;
  const frames=[frame(battle)];
  async function play(input:CombatInput) {
    expect(applyCombatInput(battle,input)).toBe(true);
    await submitCombatInput(page,input,touch);
    frames.push(frame(battle));
    if(battle.outcome==='active') expect((await savedRun(page)).combat).toEqual(battle);
  }
  await play({kind:'step',pos:{x:2,y:1}});
  await page.reload();
  await expect(page.locator('[data-afterimage-cell="1"]')).toHaveAttribute('data-cell','6');
  const cut=battle.hand.findIndex(c=>c.id==='split-second-cut');
  await play({kind:'play',index:cut,cardId:'split-second-cut',pos:{x:3,y:1}});
  expect(battle.log.some(e=>e.kind==='afterimage' && e.detail==='strike' && (e.amount??0)>0)).toBe(true);
  let played=1;
  for(let n=0;n<55 && battle.outcome==='active';n++){
    const choice=chooseCombatAction(battle,played);
    if(choice.kind==='end') {
      expect(choice.guarded).toBe(false);
      await play({kind:'end'}); played=0;
    } else if(choice.kind==='play') {
      await play({...choice,cardId:battle.hand[choice.index].id}); played++;
    } else await play(choice);
  }
  expect(battle.outcome).toBe('victory');
  await continueBattle(page,touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','reward');
  const expedition=await originalSave(page);
  await page.reload();
  await activate(page.locator('[data-replays]'),touch);
  await expect(page.locator('[data-replay-view]')).toBeVisible();
  await expect(page.locator('[data-replay-entry]')).toHaveCount(1);
  await activate(page.locator('[data-replay-entry]'),touch);
  await checkFrame(page,0,frames[0]);
  await expect(page.locator('[data-replay-prev]')).toBeDisabled();
  for(let i=1;i<frames.length;i++) {
    await activate(page.locator('[data-replay-next]'),touch);
    await checkFrame(page,i,frames[i]);
  }
  const last=frames.length-1;
  await expect(page.locator('[data-replay-next]')).toBeDisabled();
  await activate(page.locator('[data-replay-prev]'),touch);
  await checkFrame(page,last-1,frames[last-1]);
  await activate(page.locator('[data-replay-reset]'),touch);
  await checkFrame(page,0,frames[0]);
  const speeds=page.locator('select[data-replay-speed]');
  expect(await speeds.locator('option').evaluateAll(opts=>opts.map(o=>(o as HTMLOptionElement).value))).toEqual(['1','2','4']);
  await speeds.selectOption('4');
  await activate(page.locator('[data-replay-play]'),touch);
  await expect(page.locator('[data-replay-cursor]')).toHaveAttribute('data-replay-cursor',String(last),{timeout:15000});
  await checkFrame(page,last,frames[last]);
  await activate(page.locator('[data-replay-export]'),touch);
  const shareCode=await page.locator('[data-replay-code]').inputValue();
  expect(shareCode).toMatch(/^RR1:.{20,}$/);
  expect(await originalSave(page)).toBe(expedition);

  const foreign=await browser.newContext({baseURL,viewport:page.viewportSize(),locale:'zh-CN',
    isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1});
  try {
    const reader=await foreign.newPage();
    const errors=await observeBrowser(foreign,reader,new URL(baseURL!).origin);
    await reader.goto('/');
    await activate(reader.locator('[data-replays]'),touch);
    await expect(reader.locator('[data-replay-entry]')).toHaveCount(0);
    await reader.locator('[data-replay-code]').fill('损坏的回放码');
    await activate(reader.locator('[data-replay-import]'),touch);
    await expect(reader.locator('[data-replay-error]')).toHaveText(/\S/);
    await expect(reader.locator('[data-replay-entry]')).toHaveCount(0);
    await reader.locator('[data-replay-code]').fill(shareCode);
    await activate(reader.locator('[data-replay-import]'),touch);
    await checkFrame(reader,0,frames[0]);
    for(let i=1;i<=last;i++){
      await activate(reader.locator('[data-replay-next]'),touch);
      await checkFrame(reader,i,frames[i]);
    }
    expect(await originalSave(reader)).toBeNull();
    // Advance only the browser clock. Cycling speeds must change the actual wait to the next frame.
    // Use native keyboard activation here so a paused clock need not drive touch scrolling.
    await reader.emulateMedia({reducedMotion:'reduce'});
    await reader.clock.install({time:new Date('2026-12-02T04:00:00Z')});
    await reader.clock.pauseAt(new Date('2026-12-02T04:00:10Z'));
    for (const speed of [1,2,4]) {
      await reader.locator('[data-replay-reset]').press('Enter');
      await reader.locator('[data-replay-speed]').selectOption(String(speed));
      await reader.locator('[data-replay-play]').press('Enter');
      await reader.clock.runFor(1000/speed-1);
      await checkFrame(reader,0,frames[0]);
      await reader.clock.runFor(1);
      await checkFrame(reader,1,frames[1]);
      await reader.locator('[data-replay-play]').press('Enter');
      await reader.clock.runFor(1100);
      await checkFrame(reader,1,frames[1]);
    }
    await flushViewports(foreign);
    expect(errors).toEqual([]);
  } finally {await foreign.close();}
  expect(await originalSave(page)).toBe(expedition);
});
