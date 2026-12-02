import {test,expect} from './fixtures';
import {activate} from './combatInput';
import {firstBranch,restore} from './runHelpers';
import {shareRun} from '../src/engine/run/serialization';

test('从关卡列表末端进残局、重试及返回列表时均置顶，行动中的滚动由玩家控制',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  await activate(page.locator('[data-puzzles]'),touch);
  const last=page.locator('[data-puzzle="p20"]');
  await last.scrollIntoViewIfNeeded();
  const before=await page.evaluate(()=>scrollY);
  if(touch) expect(before).toBeGreaterThan(100);
  await activate(last,touch);
  async function atTop(){await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(0);}
  await atTop();
  const retry=page.locator('[data-puzzle-retry]');
  if(touch){
    await page.locator('[data-end]').scrollIntoViewIfNeeded();
    expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(100);
    // The keyboard can activate a focused control without the browser pre-scrolling the page.
    await retry.evaluate(el=>el.focus({preventScroll:true}));
    await page.keyboard.press('Enter');
  }else await activate(retry,false);
  await atTop();
  await activate(page.locator('[data-puzzle-list]'),touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','puzzles');
  await atTop();
});

test('离开商店返回星图后不继承柜台底部的滚动位置',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  await restore(page,shareRun(firstBranch(167)));
  await activate(page.locator('[data-room-type="shop"]:enabled').first(),touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','shop');
  expect(await page.evaluate(()=>window.scrollY)).toBe(0);
  const leave=page.locator('[data-leave]');
  await leave.scrollIntoViewIfNeeded();
  if(touch) expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(100);
  await activate(leave,touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','map');
  await expect(page.locator('[data-map-anchor]')).toBeInViewport({ratio:1});
  expect(await page.evaluate(()=>[scrollY,document.documentElement.scrollWidth<=innerWidth])).toEqual([0,true]);
});
