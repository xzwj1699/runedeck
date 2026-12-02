import {activate} from './combatInput';
import {expect,test,type Page} from './fixtures';
import {savedRun} from './runHelpers';

function geometry(page:Page){
  return page.evaluate(()=>{
    const box=(s:string)=>{
      const {top,left,width,height}=document.querySelector(s)!.getBoundingClientRect();
      return {top:top+scrollY,left,width,height};
    };
    return {grid:box('.grid'),hand:box('.hand-cards'),end:box('[data-end]'),height:document.documentElement.scrollHeight};
  });
}

test('快捷键速查支持设置、H 和 ?，双语切换不抢搜索输入或覆盖已有对话框',async({page,isMobile})=>{
  await page.goto('/');
  const book=page.locator('[data-open-codex]'),settings=page.locator('[data-settings]');
  await book.focus();
  await page.keyboard.press('Shift+/');
  const heading=page.locator('#quick-reference-title');
  await expect(heading).toHaveText('快捷键速查');
  await expect(heading).toBeFocused();
  const keys=page.locator('[data-quick-reference] kbd');
  await expect(keys).toContainText(['1–9','0 / -','WASD / ↑↓←→','Tab / Shift+Tab','Enter / Space','Z','R','E','U','C / F1–F3','M / V','K','H / ?','L','Esc']);
  await page.keyboard.press('l');
  await expect(heading).toHaveText('Keyboard shortcuts');
  await expect(heading).toBeFocused();
  const fits=await page.locator('[data-quick-reference]').evaluate(card=>{
    const dialog=card.closest('dialog')!.getBoundingClientRect();
    return [...card.querySelectorAll('dt,dd')].every(label=>{
      const range=document.createRange();range.selectNodeContents(label);
      return [...range.getClientRects()].every(line=>line.left>=dialog.left && line.right<=dialog.right);
    });
  });
  expect(fits,'Every English key and description fits within the dialog').toBe(true);
  await page.keyboard.press('Escape');
  await expect(book).toBeFocused();
  await activate(settings,isMobile);
  await expect(page.locator('[data-quick-reference]')).toBeVisible();
  await activate(page.locator('.settings-dialog [data-book-lang]'),isMobile);
  await expect(heading).toHaveText('快捷键速查');
  await activate(page.locator('.settings-dialog [data-close]'),isMobile);
  await expect(settings).toBeFocused();
  await page.keyboard.press('h');
  await expect(heading).toBeFocused();
  await page.keyboard.press('Escape');
  await activate(book,isMobile);
  const query=page.locator('[data-codex-search]');
  await query.focus();await page.keyboard.type('hl?');
  await expect(query).toHaveValue('hl?');
  await expect(page.locator('html')).toHaveAttribute('lang','zh-CN');
  await expect(page.locator('.settings-dialog')).toHaveCount(0);
  const close=page.locator('.codex-dialog [data-close]');
  await close.focus();await page.keyboard.press('h');
  await expect(close).toBeFocused();
  await close.press('Escape');
  await expect(book).toBeFocused();
});

test('牌桌速查回焦、撤步 Z、回合回溯 R 与方向键步移各自只执行一次',async({page,isMobile})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await page.locator('[data-seed]').fill('9');
  for(const selector of ['[data-new]','[data-start]','[data-node]:enabled'])await activate(page.locator(selector).first(),isMobile);
  const before=(await savedRun(page)).combat!;
  const start=page.locator('[data-cell="6"] [data-unit="hero"]');
  const moved=page.locator('[data-cell="7"] [data-unit="hero"]');
  const card=page.locator('[data-card="1"]');
  await expect(start).toBeVisible();
  const openingLayout=await geometry(page);
  if(!isMobile)expect(openingLayout.height).toBe(page.viewportSize()!.height);
  await card.focus();await page.keyboard.press('2');
  await expect(card).toHaveAttribute('aria-pressed','true');
  expect(await geometry(page)).toEqual(openingLayout);
  await page.keyboard.press('h');await expect(page.locator('#quick-reference-title')).toBeFocused();
  for(const key of ['e','r','z','w','1'])await page.keyboard.press(key);
  expect((await savedRun(page)).combat).toEqual(before);
  await page.keyboard.press('l');await page.keyboard.press('Escape');
  await expect(card).toBeFocused();
  await expect(card).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await page.keyboard.press('l');
  expect(await geometry(page)).toEqual(openingLayout);
  await page.keyboard.press('d');await expect(moved).toBeVisible();
  await expect(page.locator('[data-undo-approach]')).toBeEnabled();
  await page.keyboard.press('z');await expect(start).toBeVisible();
  expect((await savedRun(page)).combat).toEqual(before);
  await page.keyboard.press('z');
  await expect(page.locator('[data-turn-reset]')).toBeEnabled();
  await page.keyboard.press('Escape');await page.keyboard.press('ArrowRight');
  await expect(moved).toBeVisible();
  await expect(page.locator('[data-undo-approach]')).toBeDisabled();
  await page.keyboard.press('r');await expect(start).toBeVisible();
  await expect(page.locator('[data-turn-reset]')).toBeDisabled();
  await page.reload();
  await expect(page.locator('[data-turn-reset]')).toBeDisabled();
  await expect(start).toBeVisible();
});
