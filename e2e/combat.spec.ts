import { test, expect } from './fixtures';
import type { Page } from 'playwright/test';

async function tabTo(page: Page, selector: string): Promise<void> {
  for (let step = 0; step < 60; step++) {
    if (await page.locator(selector + ':focus').count()) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Keyboard could not reach ' + selector);
}

test('纯键盘远征：切换目标、取消、核对生命与推位预览、确认及结束回合', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await tabTo(page, '[data-seed]');
  await page.keyboard.type('9');
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('[data-new]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-hero="vanguard"]')).toBeChecked();
  await tabTo(page, '[data-start]');
  await page.keyboard.press('Enter');
  await tabTo(page, '[data-node]:enabled');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-screen="combat"]')).toBeVisible();

  // Slip Step has multiple valid destinations. Cycle forward with arrows and Tab, then reverse.
  await expect(page.locator('[data-card="2"] strong')).toHaveText('游隙步');
  await page.keyboard.press('3');
  const target = page.locator('.tile.aim');
  const first = await target.getAttribute('data-cell');
  await page.keyboard.press('ArrowRight');
  const second = await target.getAttribute('data-cell');
  expect(second).not.toBe(first);
  await page.keyboard.press('Tab');
  expect(await target.getAttribute('data-cell')).not.toBe(second);
  await page.keyboard.press('Shift+Tab');
  await expect(target).toHaveAttribute('data-cell', second!);
  await page.keyboard.press('Escape');
  await expect(target).toHaveCount(0);
  await expect(page.locator('.forecast')).toHaveCount(0);

  await expect(page.locator('[data-card="1"] strong')).toHaveText('裂地猛推');
  await page.keyboard.press('2');
  await expect(page.locator('[data-cell="8"]')).toHaveClass(/out-of-range/);
  await expect(page.locator('[data-cell="7"]')).toHaveClass(/step-enable/);
  await page.keyboard.press('d');
  await expect(page.locator('[data-cell="7"] [data-unit="hero"]')).toHaveCount(1);
  await expect(page.locator('.aim-readout')).toContainText('撞墙 +4');
  await expect(page.locator('.trajectory line')).toHaveCount(1);
  const prediction = await page.locator('.aim-readout').innerText();
  const match = /盾甲蛮兵 生命 (\d+)→(\d+) \(4 \+ 5 \+ 4\) \/ ([A-E][1-3])→([A-E][1-3])/.exec(prediction);
  expect(match, prediction).toBeTruthy();
  const [, before, after, from, to] = match!;
  const tile = (name: string) => page.locator('[data-cell]').filter({ has: page.locator('.coordinate', { hasText: name }) });
  const piece = '[data-unit="brute"]';
  await expect(tile(from).locator(piece)).toHaveAttribute('data-hp', before);
  await expect(tile(to).locator(piece)).toHaveCount(0);
  expect(Number(before) - Number(after)).toBe(13);
  await page.keyboard.press('Enter');
  await expect(tile(to).locator(piece)).toHaveAttribute('data-hp', after);
  await expect(tile(from).locator(piece)).toHaveCount(0);
  await expect(page.locator('.energy b')).toHaveText('2 / 3');

  await page.keyboard.press('1');
  await expect(page.locator('.aim-readout')).toContainText('格挡 6→13');
  await page.keyboard.press('Space');
  await expect(page.locator('.stat').filter({ hasText: '格挡' }).locator('b')).toHaveText('13');
  await page.keyboard.press('u');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('.pile-list > div')).toHaveCount(10);
  await tabTo(page, 'dialog [data-pile="discard"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('.pile-list > div')).toHaveCount(2);
  await page.keyboard.press('u');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('e');
  await expect(page.locator('.turn b')).toHaveText('02');
  await expect(page.locator('.energy b')).toHaveText('3 / 3');
});

test('触屏先预览再确认，鼠标悬浮后单击确认', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.locator('[data-seed]').fill('9');
  await page.locator('[data-new]').click();
  await page.locator('[data-start]').click();
  await page.locator('[data-node]:enabled').click();
  const dash = page.locator('[data-card="2"]');
  const start = page.locator('[data-cell="6"]');
  const target = page.locator('[data-cell="2"]');
  const hero = '[data-unit="hero"]';
  await expect(dash.locator('strong')).toHaveText('游隙步');
  const touch = testInfo.project.use.hasTouch === true;
  if (touch) {
    await dash.tap();
    await expect(target).not.toHaveClass(/\baim\b/);
    await target.tap();
    await expect(page.locator('.touch-aim-hint')).toHaveText('再点 C1 出牌');
    await expect(start.locator(hero)).toHaveCount(1);
    await expect(target.locator(hero)).toHaveCount(0);
    await expect(page.locator('.hand-cards .card')).toHaveCount(5);
    await expect(page.locator('.aim-readout')).toContainText('B2→C1');
    // Changing the card cancels the earlier confirmation, even when returning to the exact same tile.
    await page.locator('[data-card="0"]').tap();
    await dash.tap();
    await target.tap();
    await expect(start.locator(hero)).toHaveCount(1);
    await expect(page.locator('.touch-aim-hint')).toHaveText('再点 C1 出牌');
    await target.tap();
  } else {
    // Hovering a card must not hijack selection; click selects, hovering another card keeps selection, clicking again toggles off.
    await dash.hover();
    await expect(dash).toHaveAttribute('aria-pressed','false');
    await dash.click();
    await expect(dash).toHaveAttribute('aria-pressed','true');
    await page.locator('[data-card="0"]').hover();
    await expect(dash).toHaveAttribute('aria-pressed','true');
    await target.hover();
    await expect(page.locator('.aim-readout')).toContainText('B2→C1');
    await expect(start.locator(hero)).toHaveCount(1);
    await expect(page.locator('.touch-aim-hint')).toBeHidden();
    await target.click();
    await expect(page.locator('.aim-readout')).toContainText('刚刚 ·');
  }
  await expect(target.locator(hero)).toHaveCount(1);
  await expect(start.locator(hero)).toHaveCount(0);
  await expect(page.locator('.hand-cards .card')).toHaveCount(4);
  await expect(page.locator('.touch-aim-hint')).toBeHidden();
});

test('选牌后从灰色射程外敌人走到青色落点，再按预览命中', async ({page},info)=>{
  const touch=info.project.use.hasTouch===true;
  await page.goto('/');
  await page.locator('[data-seed]').fill('9');
  await page.locator('[data-new]').click();
  await page.locator('[data-start]').click();
  await page.locator('[data-node]:enabled').click();

  const card=page.locator('[data-card="1"]'),approach=page.locator('[data-cell="7"]'),enemy=page.locator('[data-cell="8"]');
  await expect(card.locator('strong')).toHaveText('裂地猛推');
  if(touch) await card.tap();
  else await page.keyboard.press('2');
  await expect(card.locator('[data-range]')).toContainText('贴身1');
  await expect(card).toHaveAttribute('aria-pressed','true');
  await expect(enemy).toHaveClass(/out-of-range/);
  await expect(enemy).not.toHaveClass(/\blegal\b/);
  await expect(enemy).toHaveAccessibleName(/超出射程（当前距离 2）/);
  await expect(approach).toHaveClass(/step-enable/);
  await expect(approach).toHaveAccessibleName(/先步移到此格即可命中 D2/);
  if(touch){
    await enemy.tap();
    await expect(page.locator('.approach-hint')).toContainText('C2 → D2');
    await approach.tap();
  }else await page.keyboard.press('d');

  await expect(approach.locator('[data-unit="hero"]')).toHaveCount(1);
  await expect(page.locator('[data-step-budget]')).toHaveText('0/1');
  await expect(card).toHaveAttribute('aria-pressed','true');
  await expect(enemy).toHaveClass(/\blegal\b/);
  await expect(enemy).not.toHaveClass(/out-of-range/);
  if(touch){
    await expect(page.locator('.touch-aim-hint')).toContainText('点 D2 出牌');
  }
  const summary=await page.locator('.aim-readout').innerText();
  const amounts=/盾甲蛮兵 生命 (\d+)→(\d+) \(4 \+ 5 \+ 4\) \/ D2→E2/.exec(summary);
  expect(amounts,summary).toBeTruthy();
  const [,before,after]=amounts!;
  await expect(enemy.locator('[data-unit="brute"]')).toHaveAttribute('data-hp',before);
  expect(Number(after)).toBeLessThan(Number(before));
  if(touch) await enemy.tap();
  else await page.keyboard.press('Enter');
  await expect(page.locator('[data-impact-vfx="wall"]').first()).toBeVisible();
  await expect(page.locator('[data-cell="9"] [data-unit="brute"]')).toHaveAttribute('data-hp',after);
  await expect(enemy.locator('[data-unit="brute"]')).toHaveCount(0);
});
