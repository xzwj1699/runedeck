import { test,expect,type Page,type Locator } from './fixtures';

async function activate(locator:Locator,touch:boolean) {
  if(touch) await locator.tap(); else await locator.press('Enter');
}

async function openJournalInEncounter(page:Page,touch:boolean) {
  await page.goto('/');
  await page.locator('[data-seed]').fill('2026');
  for(const selector of ['[data-new]','[data-start]','[data-node]:enabled','[data-open-codex]']){
    await activate(page.locator(selector).first(),touch);
  }
  await expect(page.locator('.codex-dialog')).toBeVisible();
}

test('illustrated cards, enemies, relics and charms remain discoverable across filters and live language changes',async({page,isMobile})=>{
  await openJournalInEncounter(page,isMobile);
  const search=page.locator('[data-codex-search]'),category=page.locator('[data-codex-category]'),status=page.locator('[data-codex-status]');
  const results=page.locator('[data-entry]');
  for(const [key,id,query,selector] of [
    ['card','shove','裂地猛推','svg.card-art'],
    ['enemy','chain-warden','铁链典狱长','svg.token'],
    ['relic','iron-bracer','玄铁护腕','[data-relic-art="iron-bracer"]'],
    ['charm','tidal-stone','Tidal Stone','[data-charm-art="tidal-stone"]'],
  ]){
    await category.selectOption(key);await search.fill(query);
    await expect(search).toBeFocused();
    const row=page.locator(`[data-entry="${key}:${id}"]`);
    const image=row.locator(selector);
    await expect(image).toBeVisible();
    const bounds=await image.boundingBox();
    expect(bounds!.width).toBeGreaterThanOrEqual(40);
    expect(bounds!.height).toBeGreaterThanOrEqual(32);
    await activate(row.locator('summary'),isMobile);await expect(row.locator('p')).toBeVisible();
    await expect(row.locator('p')).not.toHaveText('');
  }
  await category.selectOption('relic');await search.fill('Blacksteel');
  await status.selectOption('unseen');await expect(results).toHaveCount(0);
  await status.selectOption('seen');await expect(results).toHaveCount(1);
  const art=await results.locator('svg').first().innerHTML();
  await activate(page.locator('[data-book-lang]'),isMobile);
  await expect(search).toHaveValue('Blacksteel');await expect(status).toHaveValue('seen');
  await expect(results.locator('summary')).toContainText('Blacksteel Bracer');
  await expect(results.locator('summary')).toContainText('Relics · Discovered');
  expect(await results.locator('svg').first().innerHTML()).toEqual(art);
  await activate(results.locator('summary'),isMobile);
  await expect(results.locator('p')).toContainText('After a collision');
});

test('earned and locked medals have independent searchable progress while the journal keeps the expedition intact',async({page,isMobile})=>{
  await openJournalInEncounter(page,isMobile);
  const search=page.locator('[data-codex-search]'),status=page.locator('[data-codex-status]');
  await page.locator('[data-codex-category]').selectOption('relic');await search.fill('bracer');await status.selectOption('seen');
  await activate(page.locator('[data-codex-tab=achievements]'),isMobile);
  await expect(search).toHaveValue('');await expect(status).toHaveValue('all');
  await expect(page.locator('[data-achievement-art]')).toHaveCount(21);
  await search.fill('footfall');await status.selectOption('seen');
  const first=page.locator('[data-achievement=trailhead]');
  await expect(first).toContainText('已解锁');
  await expect(first.locator('svg[data-achievement-art=trailhead]')).toBeVisible();
  await status.selectOption('unseen');await expect(first).toHaveCount(0);
  await search.fill('冰裂声');
  await activate(page.locator('[data-book-lang]'),isMobile);
  await expect(page.locator('[data-achievement=shatter]')).toContainText('Icebreaker');
  await expect(page.locator('[data-achievement=shatter]')).toContainText('Locked');
  await activate(page.locator('[data-codex-tab=codex]'),isMobile);
  await expect(search).toHaveValue('bracer');await expect(status).toHaveValue('seen');
  await activate(page.locator('[data-codex-tab=achievements]'),isMobile);
  await expect(search).toHaveValue('冰裂声');await expect(status).toHaveValue('unseen');
  if(isMobile) await page.locator('[data-close]').tap();else await page.keyboard.press('Escape');
  await expect(page.locator('[data-screen=combat]')).toBeVisible();
  await expect(page.locator('[data-open-codex]')).toBeFocused();
});

test('the journal reuses existing illustrations during search and restores an expanded entry and gallery position across languages',async({page,isMobile},info)=>{
  await page.goto('/');
  await activate(page.locator('[data-open-codex]'),isMobile);
  const list=page.locator('[data-collection-list]'),rows=list.locator('[data-entry]'),search=page.locator('[data-codex-search]');
  const count=page.locator('[data-codex-results] .codex-count');
  await expect(count).toContainText('325 项');
  await expect(rows).toHaveCount(24);
  const startingNodes=await list.locator('*').count();
  expect(startingNodes).toBeLessThan(3200);
  const first=rows.first(),key=await first.getAttribute('data-entry');
  const svg=await first.locator('summary svg').first().elementHandle();
  if(!key||!svg)throw new Error('Initial gallery needs an illustrated card.');
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await page.evaluate(()=>{
    const samples:number[]=[];
    let start=0;
    document.addEventListener('input',()=>{start=performance.now();},true);
    document.addEventListener('input',()=>{
      document.querySelector('[data-collection-list]')?.getBoundingClientRect();
      samples.push(performance.now()-start);
      document.documentElement.dataset.searchSamples=JSON.stringify(samples);
    });
  });
  await search.fill(key.slice(key.indexOf(':')+1));
  await expect(count).not.toContainText('325 项');
  expect(await svg.evaluate(el=>el===document.querySelector('[data-collection-list] svg'))).toBe(true);
  await search.fill('');
  await expect(count).toContainText('325 项');
  expect(await svg.evaluate(el=>el===document.querySelector('[data-collection-list] svg'))).toBe(true);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  const inputMs=JSON.parse(await page.locator('html').getAttribute('data-search-samples')??'[]') as number[];
  expect(inputMs).toHaveLength(2);
  await info.attach('4x-CPU filtered input and clear',{body:JSON.stringify({initialGalleryNodes:startingNodes,inputMs}),contentType:'application/json'});
  await activate(page.locator('[data-codex-more]'),isMobile);
  await expect(rows).toHaveCount(48);
  const selected=rows.nth(24),id=await selected.getAttribute('data-entry');
  await activate(selected.locator('summary'),isMobile);
  const expanded=page.locator(`[data-entry="${id}"]`);
  await expect(expanded.locator('p')).toBeVisible();
  const before=await list.evaluate(el=>el.scrollTop);
  expect(before).toBeGreaterThan(150);
  await activate(page.locator('[data-book-lang]'),isMobile);
  await expect(count).toContainText('325 entries');
  await expect(rows).toHaveCount(48);
  await expect(expanded).toHaveJSProperty('open',true);
  await expect(expanded.locator('summary')).toBeInViewport();
  expect(await list.evaluate(el=>el.scrollTop)).toBe(before);
  await activate(page.locator('[data-book-lang]'),isMobile);
  await expect(expanded).toHaveJSProperty('open',true);
  await expect(expanded.locator('summary')).toBeInViewport();
  expect(await list.evaluate(el=>el.scrollTop)).toBe(before);
});
