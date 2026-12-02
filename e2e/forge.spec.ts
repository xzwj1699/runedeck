import { continueBattle } from './combatInput';
import { test, expect } from './fixtures';

test('从真实遭遇走到熔炉，确认融合预览并在下一战打出永久牌', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-seed]').fill('14');
  await page.locator('[data-new]').click();
  await page.locator('[data-start]').click();
  await page.locator('[data-node]:enabled').click();
  await expect(page.locator('[data-card="3"] strong')).toHaveText('裂地猛推');
  await page.keyboard.press('d');
  await page.keyboard.press('4');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-card="0"] strong')).toHaveText('回钩索');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await continueBattle(page,false);
  await expect(page.locator('[data-screen="reward"]')).toBeVisible();
  await page.locator('[data-reward="skip"]').click();
  await page.locator('[data-room-type="forge"]:enabled').click();

  const preview = page.locator('[data-forge-result]');
  await expect(preview).toHaveText('叠印·刻锋斩');
  await page.locator('[data-forge-input="base"]').selectOption('0');
  await page.locator('[data-forge-input="catalyst"]').selectOption('4');
  const fusedName = '裂地·刻锋斩';
  await expect(preview).toHaveText(fusedName);
  await expect(page.locator('.forge-preview [data-card-body]')).toContainText('向外推 3 格');
  await page.keyboard.press('Tab');
  await page.keyboard.press('u');
  await expect(page.locator('.pile-list > div')).toHaveCount(10);
  await expect(page.locator('.pile-list')).not.toContainText(fusedName);
  await page.keyboard.press('Escape');
  await page.locator('[data-forge-confirm]').click();
  await expect(page.locator('[data-forge-mode="fuse"]')).toBeDisabled();
  await page.keyboard.press('u');
  await expect(page.locator('.pile-list > div')).toHaveCount(9);
  await expect(page.locator('.pile-list strong').filter({ hasText: fusedName })).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.locator('[data-leave]').click();

  await page.locator('[data-node="a1r2l0"]:enabled').click();
  const hybrid = page.locator('.hand-cards .card.fused').filter({ hasText: fusedName });
  await expect(hybrid).toBeEnabled();
  const number = await hybrid.locator('kbd').innerText();
  await page.keyboard.press(number);
  if (!(await page.locator('.tile.legal').count())) {
    const enterRange = page.locator('.step-enable').first();
    await expect(enterRange).toBeVisible();
    await enterRange.click();
  }
  await expect(page.locator('.aim-readout')).toContainText(fusedName);
  await expect(page.locator('.trajectory line')).toHaveCount(1);
  await expect(page.locator('.aim-readout')).toContainText('斩杀');
  await page.keyboard.press('Enter');
  await continueBattle(page,false);
  await expect(hybrid).toHaveCount(0);
  await expect(page.locator('main')).toHaveAttribute('data-screen','reward');
  await page.keyboard.press('u');
  await expect(page.locator('.pile-list strong').filter({ hasText: fusedName })).toHaveCount(1);
  await expect(page.locator('.pile-list em')).toHaveText('融合');
});
