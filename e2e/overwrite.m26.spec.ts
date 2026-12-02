import {test,expect} from './fixtures';
import {activate} from './combatInput';
import {restore} from './runHelpers';
import {createRun} from '../src/engine/run/runState';
import {createCustomRun} from '../src/engine/run/custom';
import {deserializeRun,shareRun} from '../src/engine/run/serialization';
import {saveSummary} from '../src/ui/runSlots';

for(const custom of [false,true]){
  test((custom?'自定义':'标准')+'覆盖前展示对应旧档，取消回到发起按钮，再次确认只替换这一槽',async({page},info)=>{
    const touch=!!info.project.use.hasTouch;
    const old=custom?createCustomRun({seed:32,hero:'chronoblade',mutators:['field-kit']}):createRun(32,'artificer');
    const other=custom?createRun(15):createCustomRun({seed:15,hero:'elementalist',mutators:[]});
    const key=custom?'runedeck.custom.v1':'runedeck.run.v1',otherKey=custom?'runedeck.run.v1':'runedeck.custom.v1';
    const current=()=>page.evaluate(k=>localStorage.getItem(k),key);
    const companion=()=>page.evaluate(k=>localStorage.getItem(k),otherKey);
    await page.goto('/');
    await restore(page,shareRun(other));await activate(page.locator('header [data-home]'),touch);
    await restore(page,shareRun(old));await activate(page.locator('header [data-home]'),touch);
    const previous=await current(),untouched=await companion();
    await expect(page.locator(custom?'[data-custom-continue]':'[data-continue]')).toContainText(saveSummary(old,'zh'));
    await page.locator('[data-seed]').fill('444');
    await activate(page.locator(custom?'[data-custom]':'[data-new]'),touch);
    const start=page.locator(custom?'[data-custom-start]':'[data-start]'),dialog=page.getByRole('alertdialog');
    await activate(start,touch);
    await expect(dialog).toContainText(saveSummary(old,'zh'));
    await expect(dialog).toContainText('种子 32');
    const keep=dialog.locator('[data-keep-save]'),replace=dialog.locator('[data-replace-save]');
    await expect(keep).toBeFocused();await expect(replace).toBeInViewport({ratio:1});
    if(touch) await keep.tap();else await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);await expect(start).toBeFocused();
    expect(await current()).toBe(previous);
    await activate(start,touch);
    await expect(dialog).toBeVisible();
    if(touch) await replace.tap();
    else {await page.keyboard.press('Tab');await expect(replace).toBeFocused();await page.keyboard.press('Enter');}
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('main')).toHaveAttribute('data-screen','map');
    expect(deserializeRun((await current())!)).toMatchObject({phase:'map',seed:444,hero:'vanguard',visited:[]});
    expect(await companion()).toBe(untouched);
    await page.reload();await expect(page.locator('main')).toHaveAttribute('data-screen','map');
  });
}

test('确认期间旧档被另一标签页推进时先显示最新摘要',async({page,context},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  await restore(page,shareRun(createRun(8)));
  await activate(page.locator('header [data-home]'),touch);
  await activate(page.locator('[data-new]'),touch);await activate(page.locator('[data-start]'),touch);
  const dialog=page.getByRole('alertdialog');
  await expect(dialog).toContainText('种子 8');
  const tab=await context.newPage();
  await tab.goto('/');await restore(tab,shareRun(createRun(12,'elementalist')));
  await tab.close();
  await activate(dialog.locator('[data-replace-save]'),touch);
  await expect(dialog).toContainText('种子 12');await expect(dialog).toContainText('元素织者');
  await activate(dialog.locator('[data-keep-save]'),touch);
  await expect(dialog).toHaveCount(0);
  expect(deserializeRun((await page.evaluate(()=>localStorage.getItem('runedeck.run.v1')))!)?.seed).toBe(12);
});
