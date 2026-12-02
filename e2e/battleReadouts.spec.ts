import {test,expect,type Page} from './fixtures';
import {activate} from './combatInput';

async function layout(page:Page){
  await expect(page.locator('[data-battle-table] .grid')).toBeVisible();
  return page.evaluate(()=>{
    const top=(selector:string)=>document.querySelector(selector)!.getBoundingClientRect().top+window.scrollY;
    return {grid:top('.grid'),hand:top('.hand-cards'),height:document.querySelector('.battle-readouts')!.getBoundingClientRect().height};
  });
}
test('战斗三行提示同时展示，切换中英文和长意图时文字都在固定区域内',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
  await page.locator('[data-seed]').fill('6');
  for(const selector of ['[data-new]','[data-start]','[data-node]:enabled']) await activate(page.locator(selector).first(),touch);
  const read=page.locator('.battle-readouts');
  const baseline=await layout(page);
  expect(baseline.height).toBe(touch?124:112);
  const flow=await page.evaluate(()=>{
    const grid=document.querySelector('.grid')!.getBoundingClientRect(),hand=document.querySelector('.hand-cards')!.getBoundingClientRect();
    return {page:document.documentElement.scrollHeight,viewport:innerHeight,handY:hand.top,gridBottom:grid.bottom,
      aside:document.querySelector('aside')!.getBoundingClientRect().top,end:document.querySelector('[data-end]')!.getBoundingClientRect().bottom};
  });
  if(touch){
    expect(flow.page).toBeGreaterThan(flow.viewport);
    expect(flow.aside).toBeGreaterThanOrEqual(flow.gridBottom);
    expect(flow.handY).toBeGreaterThan(flow.aside);
  }else{
    expect(flow.page).toBeLessThanOrEqual(flow.viewport);
    expect(flow.end).toBeLessThanOrEqual(flow.viewport);
  }
  for(const lang of ['zh','en'] as const){
    if(lang==='en') await activate(page.locator('[data-lang]'),touch);
    const opening=await layout(page);
    const card=page.locator('[data-card="1"]');
    if(touch) await card.tap();else await page.keyboard.press('2');
    const foe=page.locator('.enemy-row[data-inspect="arch-mason"]');
    if(touch) await foe.tap();else await foe.focus();
    await expect(read.locator('.aim-readout')).toContainText(lang==='zh'?'超出射程':'Out of range');
    await expect(read.locator('.aim-readout')).not.toContainText('C2 → D2');
    await expect(read.locator('.approach-hint')).toContainText('C2 → D2');
    await expect(read.locator('.threat-readout')).toContainText(lang==='zh'?'石柱':'blocking pillar');
    const bounds=await read.evaluate(el=>{
      const b=el.getBoundingClientRect();
      return {inner:el.clientHeight,scroll:el.scrollHeight,rows:[...el.querySelectorAll('.aim-readout,.approach-hint,.threat-readout')].map(row=>{
        const range=document.createRange();range.selectNodeContents(row);
        const r=range.getBoundingClientRect();
        return {top:r.top-b.top,bottom:b.bottom-r.bottom,left:r.left-b.left,right:b.right-r.right};
      })};
    });
    expect(bounds.scroll).toBe(bounds.inner);
    for(const row of bounds.rows)for(const edge of Object.values(row))expect(edge).toBeGreaterThanOrEqual(0);
    const changed=await layout(page);
    expect(changed).toEqual(opening);
  }
  if(touch){
    // A tap on the off-screen pile uses native document scrolling, then leaves the saved battle intact.
    await page.locator('.piles [data-pile="discard"]').tap();
    await expect(page.locator('dialog[open]')).toBeVisible();
    await page.locator('dialog [data-close]').tap();
    expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(0);
    await expect(page.locator('[data-cell]')).toHaveCount(15);
  }
});
test('跨屏淡入微移 200ms，同屏更新与减弱动态没有重新播放',async({page},info)=>{
  const touch=!!info.project.use.hasTouch,main=page.locator('main');
  await page.emulateMedia({reducedMotion:'no-preference'});await page.goto('/');
  await activate(page.locator('[data-new]'),touch);
  await expect(main).toHaveCSS('animation-name','screen-arrival');
  await expect(main).toHaveCSS('animation-duration','0.2s');
  await activate(page.locator('[data-lang]'),touch);
  await expect(main).toHaveCSS('animation-name','none');
  await page.emulateMedia({reducedMotion:'reduce'});
  await activate(page.locator('header [data-home]'),touch);
  await expect(main).toHaveCSS('animation-name','none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await activate(page.locator('[data-settings]'),touch);
  await page.locator('[data-reduce-motion]').check();
  await activate(page.locator('dialog [data-close]'),touch);
  await activate(page.locator('[data-puzzles]'),touch);
  await expect(main).toHaveCSS('animation-name','none');
});
