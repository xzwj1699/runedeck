import { test,expect } from './fixtures';
import { activate,submitCombatInput } from './combatInput';

test('初次可跳过并重温实战教程，以免费步移、撞墙和融合融化完成三课',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  await expect(page.locator('[data-dismiss-tutorial]')).toBeVisible();
  await activate(page.locator('[data-dismiss-tutorial]'),touch);
  await page.reload();
  await expect(page.locator('[data-dismiss-tutorial]')).toHaveCount(0);
  await activate(page.locator('[data-tutorial]'),touch);
  await expect(page.locator('[data-tutorial-phase="walk"]')).toBeVisible();
  await submitCombatInput(page,{kind:'step',pos:{x:2,y:1}},touch);
  await expect(page.locator('[data-tutorial-phase="shove"]')).toBeVisible();
  const target=page.locator('[data-cell="8"]');
  if(touch) {await page.locator('[data-card="0"]').tap();await target.tap();}
  else await page.keyboard.press('1');
  await expect(page.locator('.aim-readout')).toContainText('撞墙');
  await expect(target.locator('[data-vital-stripe="hp"]')).toHaveAttribute('data-after','0');
  if(touch) await target.tap();else await page.keyboard.press('Enter');
  await expect(page.locator('[data-tutorial-forge]')).toBeVisible();
  await activate(page.locator('[data-tutorial-swap]'),touch);
  await activate(page.locator('[data-tutorial-fuse]'),touch);
  if(touch) {await page.locator('[data-card="0"]').tap();await target.tap();}
  else await page.keyboard.press('1');
  await expect(page.locator('.aim-readout')).toContainText('融化');
  if(touch) await target.tap();else await page.keyboard.press('Enter');
  await expect(page.locator('[data-tutorial-complete]')).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('runedeck.run.v1'))).toBeNull();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
