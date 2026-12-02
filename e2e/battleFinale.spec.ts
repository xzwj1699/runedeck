import { test,expect,type Page } from './fixtures';
import { continueBattle,submitCombatInput } from './combatInput';
import { restore,savedRun } from './runHelpers';
import { closingPosition,lastStand } from '../test-support/finalBoards';
import { shareRun } from '../src/engine/run/serialization';
import { finishBattle } from '../src/engine/run/runState';
import { applyCombatInput } from '../src/engine/combat/input';
import { endTurn } from '../src/engine/combat/resolver';
import type { TurnFrame } from '../src/engine/combat/turnSequence';
import { friendlyTargets,battleHighlights } from '../src/ui/turnReport';

async function freeze(page:Page){
  await page.clock.install({time:new Date('2026-12-02T04:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-02T04:00:04Z'));
}
async function tapAt(page:Page,selector:string){
  const box=await page.locator(selector).boundingBox();
  if(!box) throw new Error('Missing touch target '+selector);
  await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
}

for(const rank of ['battle','elite','boss'] as const){
  test(rank+' 致命一击保留同一棋盘，终局可刷新且只结算一次',async({page},info)=>{
    const touch=!!info.project.use.hasTouch,{run,input}=closingPosition(rank),state=run.combat!;
    if(input.kind!=='play') throw new Error('Expected a lethal card');
    await page.goto('/');
    await restore(page,shareRun(run));
    const grid=await page.locator('.grid').elementHandle();
    const target='[data-cell="'+(input.pos.x+5*input.pos.y)+'"]';
    if(touch){
      await page.locator('[data-card="'+input.index+'"]').tap();await page.locator(target).tap();
    }else{
      await page.keyboard.press(String(input.index+1));
      for(let i=0;i<15 && !(await page.locator(target).getAttribute('class'))?.split(' ').includes('aim');i++) await page.keyboard.press('ArrowRight');
    }
    await expect(page.locator(target)).toHaveClass(/\baim\b/);
    await freeze(page);
    if(touch) await tapAt(page,target);else await page.keyboard.press('Enter');
    expect(applyCombatInput(state,input)).toBe(true);
    expect(state.outcome).toBe('victory');
    expect((await savedRun(page)).combat).toEqual(state);
    expect(await grid?.evaluate(el=>el.isConnected)).toBe(true);
    expect(await page.locator('.motion-layer').count()).toBe(1);
    if(rank==='boss') expect(await page.locator('[data-boss-shatter]').count()).toBe(1);
    const result=page.locator('[data-battle-result="victory"]');
    await page.clock.runFor(649);
    expect(await result.count()).toBe(0);
    if(rank==='elite'){
      if(touch) await tapAt(page,'[data-impact-continuation]');else await page.keyboard.press('Space');
    }else{
      await page.clock.runFor(1);
      expect(await result.count()).toBe(1);
      await expect(result.locator('button')).toBeFocused();
      await expect(result.locator('[data-battle-stats]')).toContainText('回合 '+state.turn+' · 最高连击 ×'+battleHighlights(state.log).best);
      expect(await grid?.evaluate(el=>el.isConnected)).toBe(true);
      await page.reload();
      expect((await savedRun(page)).combat).toEqual(state);
      await expect(result.locator('button')).toBeFocused();
      if(touch){
        await result.locator('button').scrollIntoViewIfNeeded();
        await tapAt(page,'[data-battle-result] button');
      }else await page.keyboard.press('Space');
    }
    expect(finishBattle(run)).toBe(true);
    await expect(page.locator('main')).toHaveAttribute('data-screen','reward');
    expect(await savedRun(page)).toEqual(run);
    await page.reload();
    expect(await savedRun(page)).toEqual(run);
    expect(await page.locator('[data-battle-continue]').count()).toBe(0);
  });
}

test('逐怪250ms显示友军误伤与攻击路径，跳过或减弱动态都保存同一回合',async({page},info)=>{
  const touch=!!info.project.use.hasTouch,{run}=closingPosition('volley'),code=shareRun(run);
  const expected=run.combat!,all:TurnFrame[]=[];
  endTurn(expected,undefined,f=>all.push(f));
  const beats=all.filter(f=>f.actor),first=beats[0],second=beats[1];
  await page.goto('/');
  await restore(page,code);
  const end=page.locator('[data-end]');
  await end.scrollIntoViewIfNeeded();
  await freeze(page);
  if(touch) await tapAt(page,'[data-end]');else await page.keyboard.press('e');
  const rendered=page.locator('[data-enemy-sequence]');
  if(await rendered.getAttribute('data-enemy-beat')!==first.actor!.id) await page.clock.runFor(250);
  await expect(rendered).toHaveAttribute('data-enemy-beat',first.actor!.id);
  await expect(page.locator('[data-beat-skip]')).toBeInViewport({ratio:1});
  expect(await page.locator('[data-beat-ray]').count()).toBe(1);
  expect(await page.locator('[data-beat-friendly]').count()).toBe(friendlyTargets(first).length);
  await expect(rendered).toContainText('误伤');
  expect((await savedRun(page)).combat).toEqual(expected);
  await page.clock.runFor(249);
  await expect(rendered).toHaveAttribute('data-enemy-beat',first.actor!.id);
  await page.clock.runFor(1);
  await expect(rendered).toHaveAttribute('data-enemy-beat',second.actor!.id);
  if(touch) {
    await expect(page.locator('[data-beat-skip]')).toBeInViewport({ratio:1});
    await tapAt(page,'[data-beat-skip]');
  }else await page.keyboard.press('Space');
  expect(await rendered.count()).toBe(0);
  await expect(page.locator('.turn b')).toHaveText(String(expected.turn).padStart(2,'0'));
  expect((await savedRun(page)).combat).toEqual(expected);
  await page.clock.resume();
  await page.emulateMedia({reducedMotion:'reduce'});
  await restore(page,code);
  await submitCombatInput(page,{kind:'end'},touch);
  expect(await rendered.count()).toBe(0);
  await expect(page.locator('[data-enemy-summary]')).toContainText('误伤');
  expect((await savedRun(page)).combat).toEqual(expected);
});

test('敌方致命回合即存陨落终局，减少动态无需等待，刷新后可查看结算',async({page},info)=>{
  const touch=!!info.project.use.hasTouch,{run,next}=lastStand();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await restore(page,shareRun(run));
  await expect(page.locator('[data-end]')).toBeVisible();
  if(touch) await page.locator('[data-end]').tap();else await page.keyboard.press('e');
  const result=page.locator('[data-battle-result="defeat"]');
  expect(await result.count()).toBe(1);
  await expect(result.locator('button')).toContainText('查看结算');
  expect((await savedRun(page)).combat).toEqual(next);
  await page.reload();
  await continueBattle(page,touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','defeat');
  expect((await savedRun(page)).hp).toBe(0);
});
