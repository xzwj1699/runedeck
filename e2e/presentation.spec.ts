import type { Page } from 'playwright/test';
import { test, expect } from './fixtures';

async function checkViewport(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
    headerEdges: [...document.querySelectorAll('.header-actions button')].map(button => {
      const { left, right } = button.getBoundingClientRect();
      return { left, right };
    }),
    dialogRight: document.querySelector('dialog')?.getBoundingClientRect().right ?? 0,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
  for (const { left, right } of dimensions.headerEdges) {
    expect(left).toBeGreaterThanOrEqual(-1);
    expect(right).toBeLessThanOrEqual(dimensions.viewport + 1);
  }
  expect(dimensions.dialogRight).toBeLessThanOrEqual(dimensions.viewport + 1);
}

async function startCombat(page: Page) {
  await page.goto('/');
  await page.locator('[data-seed]').fill('2026');
  await page.locator('[data-new]').click();
  await page.locator('[data-start]').click();
  await page.locator('[data-node]:enabled').first().click();
  await expect(page.locator('[data-screen]')).toHaveAttribute('data-screen','combat');
}

test('the local calendar challenge records a finished run in its leaderboard and history', async ({page}) => {
  // In Asia/Shanghai this is December 2. UTC is still December 1.
  await page.clock.setFixedTime(new Date('2026-12-02T00:32:00+08:00'));
  await page.goto('/');
  const today = await page.evaluate(() => {
    const d = new Date();
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  });
  expect(today).toBe('2026-12-02');
  await expect(page.locator('.daily-entry')).toContainText(today);
  const modifiers = await page.locator('.daily-entry li').allTextContents();
  expect(modifiers).toHaveLength(2);
  await page.locator('[data-daily]').click();
  await expect(page.locator('.daily-info li')).toHaveText(modifiers);
  await expect(page.locator('[data-ascension]')).toHaveCount(0);
  await page.locator('[data-start]').click();
  await page.locator('.run-challenge summary').click();
  await expect(page.locator('.run-challenge li')).toHaveText(modifiers);
  await page.locator('.run-challenge summary').click();

  // Passing turns is a legal way to finish. A daily forge can replace the opening battle.
  let outcome = '';
  let turnVisits = 0;
  for(let step=0;step<320;step++){
    const screen=await page.locator('main').getAttribute('data-screen');
    if(screen==='defeat'||screen==='victory'){outcome=screen;break;}
    if(screen==='map') {
      turnVisits=0;
      const battles=page.locator('[data-room-type=battle]:enabled,[data-room-type=elite]:enabled,[data-room-type=boss]:enabled');
      await ((await battles.count()) ? battles.first() : page.locator('[data-node]:enabled').first()).click();
    } else if(screen==='combat') {
      // Some daily foes cannot hit the starting lane. Fight through those rooms.
      if(++turnVisits>10) {
        const attack=page.locator('.hand-cards .card.attack:enabled').first();
        if(await attack.count()) {
          await attack.click();
          await page.keyboard.press('Enter');
        }
      }
      if(await page.locator('[data-screen=combat]').count()) await page.keyboard.press('e');
    }
    else if(screen==='reward') await page.locator('[data-reward=skip]').click();
    else if(screen==='event') await page.locator('[data-event]:enabled').last().click();
    else await page.locator('[data-leave]').click();
  }
  expect(outcome,'daily expedition reached a genuine terminal screen').toMatch(/^(defeat|victory)$/);
  await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-tab=daily]').click();
  const best = page.locator('.ledger tbody tr');
  await expect(best).toHaveCount(1);
  await expect(best).toContainText(today.replaceAll('-',''));
  await expect(best).toContainText(outcome==='victory'?'胜利':'落败');
  const score = await best.locator('td').last().textContent();
  expect(Number(score)).toBeGreaterThan(0);
  await page.locator('[data-codex-tab=history]').click();
  await expect(page.locator('.ledger tbody tr')).toContainText('每日挑战');
  await expect(page.locator('.ledger tbody tr td').last()).toHaveText(score!);
  await page.reload();
  await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-tab=daily]').click();
  await expect(page.locator('.ledger tbody tr td').last()).toHaveText(score!);
});

test('bilingual catalog lookup, discovered entries and the achievement wall use normal game progress', async ({page}) => {
  await startCombat(page);
  const toast = page.locator('.achievement-toast').filter({hasText:'第一步'});
  await expect(toast).toBeVisible();
  await page.locator('[data-open-codex]').click();
  await expect(page.locator('[data-codex-results] .codex-count')).toContainText('300 项');
  await page.locator('[data-codex-category]').selectOption('reaction');
  const search=page.locator('[data-codex-search]');
  await search.fill('Melt');
  await expect(search).toBeFocused();
  await expect(page.locator('[data-entry]')).toHaveCount(1);
  await page.locator('[data-entry] summary').press('Enter');
  await expect(page.locator('[data-entry] p')).toContainText('10');
  await page.locator('[data-codex-category]').selectOption('relic');
  await search.fill('玄铁护腕');
  await expect(page.locator('[data-entry] summary')).toContainText('已发现');
  await page.locator('[data-codex-tab=achievements]').click();
  await expect(page.locator('[data-achievement]')).toHaveCount(21);
  await expect(page.locator('[data-achievement=trailhead]')).toContainText('已解锁');
  await page.keyboard.press('Escape');
  await page.locator('[data-lang]').click();
  await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-tab=codex]').click();
  await page.locator('[data-codex-category]').selectOption('reaction');
  await search.fill('超导');
  await expect(page.locator('[data-entry] summary')).toContainText('Superconduct');
  await page.locator('[data-codex-category]').selectOption('card');
  await search.fill('时序影刃');
  await expect(page.locator('[data-entry][data-school=chronoblade]')).toHaveCount(36);
  await expect(page.locator('[data-entry="card:split-second-cut"]')).toContainText('Split-second Cut');
  await checkViewport(page);
});

test('native audio controls persist separate mixes and honor both motion preferences', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  await page.locator('[data-settings]').click();
  const music=page.locator('[data-volume=music]'),sfx=page.locator('[data-volume=sfx]');
  await music.focus();
  await music.press('Home');
  await music.press('ArrowRight');
  await sfx.focus();
  await sfx.press('End');
  await sfx.press('ArrowLeft');
  await expect(page.locator('[data-volume-value=music]')).toHaveText('1%');
  await expect(page.locator('[data-volume-value=sfx]')).toHaveText('99%');
  await page.locator('[data-mute=music]').check();
  await page.locator('[data-mute=sfx]').check();
  await page.locator('[data-reduce-motion]').check();
  await expect(page.locator('html')).toHaveClass(/reduce-motion/);
  await checkViewport(page);
  await page.reload();
  await page.locator('[data-settings]').click();
  await expect(music).toHaveValue('1');
  await expect(sfx).toHaveValue('99');
  await expect(page.locator('[data-mute=music]')).toBeChecked();
  await expect(page.locator('[data-mute=sfx]')).toBeChecked();
  await page.locator('[data-mute=music]').uncheck();
  await expect(page.locator('[data-mute=sfx]')).toBeChecked();
  await page.locator('[data-reduce-motion]').uncheck();
  await expect(page.locator('html')).not.toHaveClass(/reduce-motion/);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('html')).toHaveClass(/reduce-motion/);
  await expect(page.locator('[data-reduce-motion]')).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-settings]')).toBeFocused();
});

test('the board, active aim and hero resources survive a live language switch on both layouts', async ({page}) => {
  await startCombat(page);
  await checkViewport(page);
  const board = () => page.locator('[data-cell] [data-unit]').evaluateAll(nodes => nodes.map(node=>[
    node.closest('[data-cell]')?.getAttribute('data-cell'),node.getAttribute('data-unit'),node.getAttribute('data-hp'),
  ]));
  const turn = await page.locator('.turn b').innerText();
  const energy = await page.locator('.stat.energy b').innerText();
  const before = await board();
  await page.keyboard.press('1');
  const aimed=await page.locator('[data-cell].aim').getAttribute('data-cell');
  await expect(page.locator('.aim-readout')).toContainText('能量');
  await page.locator('[data-lang]').click();
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await expect(page.locator('[data-card="0"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-cell].aim')).toHaveAttribute('data-cell',aimed!);
  await expect(page.locator('.aim-readout')).toContainText('Energy');
  await expect(page.locator('.turn b')).toHaveText(turn);
  await expect(page.locator('.stat.energy b')).toHaveText(energy);
  expect(await board()).toEqual(before);
  await checkViewport(page);
  await page.keyboard.press('Escape');
  const enemy=page.locator('.enemy-row').first();
  await enemy.focus();
  await expect(page.locator('.threat-readout')).toBeVisible();
  await page.locator('[data-end]').click();
  await expect(page.locator('.turn b')).not.toHaveText(turn);
  await expect(page.locator('[data-cell]')).toHaveCount(15);
  await checkViewport(page);
});
