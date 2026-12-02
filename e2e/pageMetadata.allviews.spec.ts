import { expect, test } from './fixtures';
import { activate } from './combatInput';

test('内联站标与离线说明随语言切换，断网后已打开的页面仍可操作', async ({page,context,isMobile}) => {
  await page.goto('/');
  const name = page.locator('meta[name="application-name"]');
  const description = page.locator('meta[name="description"]');
  await expect(page).toHaveTitle('弈界牌阵 · RuneDeck');
  await expect(name).toHaveAttribute('content','弈界牌阵');
  await expect(description).toHaveAttribute('content',/本地服务器离线游玩/);
  const icon = page.locator('link[rel="icon"][type="image/svg+xml"]');
  const href = await icon.getAttribute('href');
  expect(href).toMatch(/^data:image\/svg\+xml,/);
  const svg = decodeURIComponent(href!.slice(href!.indexOf(',')+1));
  expect(await page.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml, 'image/svg+xml');
    return doc.documentElement.localName === 'svg' && doc.querySelectorAll('path').length > 0;
  },svg)).toBe(true);

  await activate(page.locator('[data-open-codex]'),isMobile);
  await expect(page.locator('.codex-dialog')).toBeVisible();
  await context.setOffline(true);
  try {
    await activate(page.locator('[data-book-lang]'),isMobile);
    await expect(page.locator('html')).toHaveAttribute('lang','en');
    await expect(page).toHaveTitle('RuneDeck · Tactical deckbuilder');
    await expect(name).toHaveAttribute('content','RuneDeck');
    await expect(description).toHaveAttribute('content',/locally to play offline/);
    await activate(page.locator('dialog [data-close]'),isMobile);
    await activate(page.locator('[data-open-codex]'),isMobile);
    await expect(page.locator('#codex-title')).toContainText('Expedition journal');
  } finally {
    await context.setOffline(false);
  }
  await page.reload();
  await expect(page).toHaveTitle('RuneDeck · Tactical deckbuilder');
  await activate(page.locator('[data-lang]'),isMobile);
  await expect(description).toHaveAttribute('content',/本地服务器离线游玩/);
});
