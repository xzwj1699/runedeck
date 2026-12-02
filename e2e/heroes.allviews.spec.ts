import { test, expect } from './fixtures';
import { createProfile } from '../src/engine/meta/profile';

test('hero gallery shows four careers and eight starter crests through a live language change',async({page})=>{
  const profile=createProfile();
  profile.ascension.artificer=3;
  profile.history=[{id:'archived',hero:'artificer',outcome:'victory',seed:42,act:3,rooms:36,ascension:2,score:4620}];
  await page.addInitScript(data=>localStorage.setItem('runedeck.profile.v1',data),JSON.stringify(profile));
  await page.goto('/');
  await page.locator('[data-new]').click();
  const card=page.locator('.hero-choice.artificer');
  await expect(card).toContainText('机关构筑');
  await expect(card).toContainText('胜场 1 · 已解锁 A3');
  await expect(page.locator('.hero-core-card svg')).toHaveCount(8);
  await card.click();
  await page.locator('[data-lang]').click();
  await expect(card).toContainText('Construct engine');
  await expect(card).toContainText('Wins 1 · Unlocked A3');
  await expect(card.locator('input')).toBeChecked();
  for(const crest of await page.locator('.hero-core-card svg').all()) await expect(crest).toBeVisible();
});
