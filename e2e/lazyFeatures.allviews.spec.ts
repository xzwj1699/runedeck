import { expect, test, type Page } from './fixtures';
import { activate } from './combatInput';
import { savedRun } from './runHelpers';
import { commitPuzzle,startPuzzle,writePuzzle } from '../src/engine/puzzles/session';
import { readProfile } from '../src/engine/meta/profile';

const featureFile = /\/(journalBrowser|workshop|replayShelf|replayPlayer|puzzleFeature)-[\w-]+\.js$/;

function watchModules(page: Page) {
  const loaded: string[] = [];
  page.on('request', request => {
    const feature = featureFile.exec(new URL(request.url()).pathname)?.[1];
    if (feature) loaded.push(feature);
  });
  return loaded;
}

test('旧档残局已通关时，直接查看图鉴也能补存最佳成绩',async({page,isMobile})=>{
  const attempt=startPuzzle('p01');
  expect(commitPuzzle(attempt,{kind:'play',index:0,cardId:'strike',pos:{x:2,y:1}})).toBe(true);
  await page.addInitScript(raw=>localStorage.setItem('runedeck.puzzle.v1',raw),writePuzzle(attempt));
  const loaded=watchModules(page);
  await page.goto('/');
  await expect(page.locator('[data-new]')).toBeVisible();
  expect(loaded).toEqual([]);
  await activate(page.locator('[data-open-codex]'),isMobile);
  const modes=page.locator('[data-codex-tab="modes"]');
  await expect(modes).toBeVisible();
  expect(loaded).toEqual(['journalBrowser']);
  await activate(modes,isMobile);
  await expect(page.locator('[data-puzzle-best="p01"]')).toContainText('最佳 1 次行动');
  await expect(modes).toBeFocused();
  const profile=readProfile(await page.evaluate(()=>localStorage.getItem('runedeck.profile.v1')??''));
  expect(profile.puzzleBests.p01).toBe(1);
  expect(loaded).toEqual(['journalBrowser','puzzleFeature']);
});

test('标题冷启动与按需下载、工坊草稿和焦点均能从玩家入口验证', async ({page, isMobile}) => {
  const loaded = watchModules(page);
  const use = (selector: string) => activate(page.locator(selector).first(), isMobile);
  await page.goto('/');
  await expect(page.locator('[data-new]')).toBeVisible();
  expect(loaded).toEqual([]);
  const entry = await page.locator('script[type="module"][src]').getAttribute('src');
  const payload = await page.evaluate(path => {
    const url = new URL(path!, document.baseURI).href;
    const scripts = (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter(resource => new URL(resource.name).pathname.endsWith('.js'));
    return {entry:scripts.find(resource=>resource.name===url)?.decodedBodySize,
      total:scripts.reduce((bytes,resource)=>bytes+resource.decodedBodySize,0)};
  }, entry);
  expect(payload.entry).toBeGreaterThan(0);
  expect(payload.entry).toBeLessThan(400_000);
  expect(payload.total,'All JavaScript fetched by the cold title screen').toBeLessThan(400_000);

  await use('[data-open-codex]');
  await expect(page.locator('.codex-dialog')).toBeVisible();
  await use('[data-codex-tab="achievements"]');
  await expect(page.locator('[data-achievement]').first()).toBeVisible();
  await use('dialog [data-close]');
  await expect(page.locator('[data-open-codex]')).toBeFocused();
  expect(loaded).toEqual(['journalBrowser']);
  await use('[data-replays]');
  await expect(page.locator('[data-replay-view]')).toBeVisible();
  await use('dialog [data-close]');
  await expect(page.locator('[data-replays]')).toBeFocused();
  expect(loaded.slice().sort()).toEqual(['journalBrowser','replayPlayer','replayShelf']);

  await use('[data-puzzles]');
  await expect(page.locator('[data-puzzle]')).toHaveCount(20);
  await expect(page.locator('[data-puzzle]').first()).toBeFocused();
  expect(loaded.at(-1)).toBe('puzzleFeature');
  await use('[data-workshop]');
  await expect(page.locator('[data-ws-cell]')).toHaveCount(15);
  await expect(page.locator('main h1')).toBeFocused();
  expect(loaded.at(-1)).toBe('workshop');
  expect(new Set(loaded).size).toBe(loaded.length);
  await page.locator('[data-ws-name]').fill('断桥试题');
  await page.reload();
  await expect(page.locator('[data-ws-name]')).toHaveValue('断桥试题');
  await use('[data-puzzle-list]');
  await use('[data-puzzle="p02"]');
  await expect(page.locator('.puzzle-tools summary')).toBeFocused();
  await page.reload();
  await expect(page.locator('main')).toHaveAttribute('data-screen','puzzle');
  await expect(page.locator('[data-puzzle-count]')).toHaveAttribute('data-puzzle-count','0');
});

test('延迟到达的图鉴不会在玩家转去回放后抢焦点', async ({page, isMobile}) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const journal = /\/journalBrowser-[\w-]+\.js$/;
  await page.route(journal, async route => { await gate; await route.continue(); });
  await page.goto('/');
  const requested = page.waitForRequest(journal);
  await activate(page.locator('[data-open-codex]'),isMobile);
  try {
    await requested;
    await page.keyboard.press('Escape');
    await activate(page.locator('[data-replays]'),isMobile);
    await expect(page.locator('[data-replay-view]')).toBeVisible();
  } finally {
    release();
  }
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.codex-dialog')).toHaveCount(0);
  await expect(page.locator('[data-replay-view]')).toBeVisible();
  expect(await page.locator('[data-replay-view]').evaluate(el=>el.contains(document.activeElement))).toBe(true);
  await activate(page.locator('dialog [data-close]'),isMobile);
  await expect(page.locator('[data-replays]')).toBeFocused();
  await activate(page.locator('[data-open-codex]'),isMobile);
  await expect(page.locator('.codex-dialog')).toBeVisible();
});

test('战中载入图鉴保留当前手牌、尺寸和等待期间选择的语言',async({page,isMobile})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await page.locator('[data-seed]').fill('9');
  for(const selector of ['[data-new]','[data-start]','[data-node]:enabled'])
    await activate(page.locator(selector).first(),isMobile);
  const card=page.locator('[data-card="1"]');
  if(isMobile)await card.tap();else {await expect(card).toBeVisible();await page.keyboard.press('2');}
  await expect(card).toHaveAttribute('aria-pressed','true');
  const before=await savedRun(page);
  const geometry=()=>page.evaluate(()=>['.grid','.hand-cards','.battle-readouts','[data-end]'].map(key=>{
    const box=document.querySelector(key)!.getBoundingClientRect();
    return [box.left+scrollX,box.top+scrollY,box.width,box.height];
  }));
  const rects=await geometry();
  let release!:()=>void;
  const gate=new Promise<void>(done=>{release=done;});
  const journal=/\/journalBrowser-[\w-]+\.js$/;
  await page.route(journal,async route=>{await gate;await route.continue();});
  const fetching=page.waitForRequest(journal);
  await activate(page.locator('[data-open-codex]'),isMobile);
  try {
    await fetching;
    await expect(page.locator('[data-feature-notice]')).toBeVisible();
    expect(await geometry()).toEqual(rects);
    await activate(page.locator('[data-lang]'),isMobile);
    await expect(page.locator('[data-feature-notice]')).toContainText('Loading');
  } finally {
    release();
  }
  await expect(page.locator('#codex-title')).toContainText('Expedition journal');
  await activate(page.locator('.codex-dialog [data-close]'),isMobile);
  await expect(card).toHaveAttribute('aria-pressed','true');
  expect((await savedRun(page)).combat).toEqual(before.combat);
});

test('冷开残局时按下的选牌键只交给当前棋盘，帮助面板隔离排队输入',async({page,isMobile})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  const controls=/\/battleFeature-[\w-]+\.js$/;
  for(const showHelp of [false,true]){
    let release!:()=>void;
    const gate=new Promise<void>(done=>{release=done;});
    // Each navigation back to the saved title starts with a fresh module registry.
    await page.route(controls,async route=>{await gate;await route.continue();});
    await page.goto('/');
    await activate(page.locator('[data-puzzles]'),isMobile);
    const level=page.locator('[data-puzzle="p05"]');
    await expect(level).toBeVisible();
    await activate(level,isMobile);
    try{
      await expect(page.locator('[data-recording-status]')).toBeVisible();
      await page.keyboard.press('2');
      if(showHelp)await page.keyboard.press('h');
    }finally{release();}
    const card=page.locator('[data-card="1"]');
    await expect(card).toBeVisible();
    if(showHelp){
      await expect(page.locator('.settings-dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(card).toHaveAttribute('aria-pressed','false');
    }else{
      await expect(card).toHaveAttribute('aria-pressed','true');
    }
    await activate(page.locator('header.mast [data-home]'),isMobile);
    await expect(page.locator('[data-new]')).toBeVisible();
    await page.unroute(controls);
  }
});

test('模块首次加载失败，可从提示重新载入并续接已保存的战斗',async({page,isMobile})=>{
  await page.goto('/');
  await page.locator('[data-seed]').fill('9');
  for(const selector of ['[data-new]','[data-start]','[data-node]:enabled'])
    await activate(page.locator(selector).first(),isMobile);
  await expect(page.locator('[data-card="1"]')).toBeVisible();
  await page.keyboard.press('2');await page.keyboard.press('d');
  await expect(page.locator('[data-undo-approach]')).toBeEnabled();
  const before=(await savedRun(page)).combat;
  await page.route(/\/journalBrowser-[\w-]+\.js$/,route=>route.fulfill({
    contentType:'text/javascript',body:'throw new Error("Module unavailable during first import")'
  }),{times:1});
  await activate(page.locator('[data-open-codex]'),isMobile);
  await expect(page.locator('[data-feature-notice]')).toContainText('加载失败');
  await activate(page.locator('[data-reload-feature]'),isMobile);
  await expect(page.locator('[data-undo-approach]')).toBeEnabled();
  expect((await savedRun(page)).combat).toEqual(before);
  await activate(page.locator('[data-open-codex]'),isMobile);
  await expect(page.locator('.codex-dialog')).toBeVisible();
});
