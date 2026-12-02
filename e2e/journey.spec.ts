import type { Page } from 'playwright/test';
import { test, expect } from './fixtures';
import { applyBotAction, nextBotAction } from '../src/engine/ai/bot';
import { canImprint } from '../src/engine/cards/fusion';
import { previewCardPlay } from '../src/engine/combat/preview';
import { validTargets } from '../src/engine/combat/resolver';
import { getHero } from '../src/engine/combat/state';
import { heroes, type HeroDef } from '../src/engine/heroes';
import { relicCatalog } from '../src/engine/relics/catalog';
import { eventCatalog } from '../src/engine/run/events';
import { availableNodes, createRun, resolveEvent, type RunState } from '../src/engine/run/runState';
import { deserializeRun, importRun, shareRun } from '../src/engine/run/serialization';

async function savedRun(page: Page): Promise<RunState> {
  const json = await page.evaluate(() => localStorage.getItem('runedeck.run.v1'));
  const run = deserializeRun(json ?? '');
  if (!run) throw new Error('No valid persisted run after a completed UI action');
  return run;
}

/** Generate a checkpoint through the same legal actions as a player. The browser enters the next room. */
function firstBranch(seed: number): RunState {
  const run = createRun(seed);
  let plays = 0;
  for (let i = 0; i < 150; i++) {
    const action = nextBotAction(run, plays);
    if (!applyBotAction(run, action)) throw new Error('Illegal first-room checkpoint action ' + action.kind);
    plays = action.kind === 'play' ? plays + 1 : 0;
    if (run.phase === 'map' && run.visited.length === 1) return run;
  }
  throw new Error('First battle did not lead to a map');
}

async function restore(page: Page, code: string): Promise<void> {
  await page.locator('[data-share]').click();
  await page.locator('[data-code]').fill(code);
  await page.locator('[data-import]').click();
  await expect(page.locator('dialog')).toHaveCount(0);
}

async function fits(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
}

async function startHero(page: Page, hero: HeroDef): Promise<void> {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await page.locator('[data-seed]').fill('167');
  await page.locator('[data-new]').click();
  await page.locator('label.hero-choice').filter({ has: page.locator(`[data-hero="${hero.id}"]`) }).click();
  await expect(page.locator(`[data-hero="${hero.id}"]`)).toBeChecked();
  await expect(page.locator('.hero-details')).toContainText(hero.lore.zh);
  await expect(page.locator('.hero-details')).toContainText(relicCatalog.get(hero.starterRelic)!.name.zh);
  await expect(page.locator('.hero-details')).toContainText('初始牌组 · 10');
  await fits(page);
  await page.locator('[data-start]').click();
  await expect(page.locator('main')).toHaveAttribute('data-screen','map');
}

for (const hero of heroes) {
  test(`${hero.id} starts with its shown loadout, enters a reachable encounter and restores the room`, async ({ page }) => {
    await startHero(page,hero);
    const map = await savedRun(page);
    expect(map.hero).toBe(hero.id);
    expect(map.deck).toEqual(hero.starterDeck());
    expect(map.relics).toEqual([hero.starterRelic]);
    await expect(page.locator('[data-node]:enabled')).toHaveCount(1);
    const boss = page.locator('[data-room-type="boss"]');
    await expect(boss).toBeDisabled();
    await fits(page);
    await page.locator('[data-node]:enabled').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toHaveAttribute('data-screen','combat');
    await expect(page.locator('[data-cell]')).toHaveCount(15);
    const entered = await savedRun(page);
    expect(entered.visited).toEqual([availableNodes(map)[0].id]);
    expect(getHero(entered.combat!).name.zh).toBe(hero.name.zh);
    expect(getHero(entered.combat!).hp).toBe(hero.maxHp);
    await expect(page.locator('[data-unit="hero"]')).toHaveAttribute('data-hp',String(hero.maxHp));
    if (hero.id === 'artificer') await expect(page.locator('[data-unit^="glimmer-turret"]')).toHaveCount(1);
    await page.reload();
    await expect(page.locator('main')).toHaveAttribute('data-screen','combat');
    expect(await savedRun(page)).toEqual(entered);
    await fits(page);
  });
}

test('mid-combat auto-save preserves exact card, HP and RNG state through refresh, Continue and RD1 import', async ({ page }) => {
  await startHero(page,heroes[0]);
  await page.locator('[data-node]:enabled').click();
  const before = (await savedRun(page)).combat!;
  // Pick a non-terminal action and the first legal target presented by keyboard selection.
  const index = before.hand.findIndex((_, i) => {
    const target = validTargets(before,i)[0];
    return target && !previewCardPlay(before,i,target)!.units.some(delta=>delta.lethal);
  });
  expect(index).toBeGreaterThanOrEqual(0);
  await page.keyboard.press(String(index + 1));
  await expect(page.locator(`[data-card="${index}"]`)).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('Enter');
  const after = await savedRun(page);
  expect(after.combat!.log.slice(before.log.length).some(e=>e.kind==='play' && e.detail===before.hand[index].id)).toBe(true);
  const hand = await page.locator('[data-card] strong').allTextContents();
  await page.reload();
  await expect(page.locator('main')).toHaveAttribute('data-screen','combat');
  expect(await page.locator('[data-card] strong').allTextContents()).toEqual(hand);
  expect(await savedRun(page)).toEqual(after);

  await page.locator('[data-share]').click();
  const code = await page.locator('[data-code]').inputValue();
  expect(importRun(code)).toEqual(after);
  await page.keyboard.press('Escape');
  await page.locator('header [data-home]').click();
  await expect(page.locator('[data-continue]')).toBeVisible();
  await page.reload();
  await page.locator('[data-continue]').click();
  expect(await savedRun(page)).toEqual(after);

  await page.locator('header [data-home]').click();
  await page.locator('[data-share]').click();
  await page.locator('[data-code]').fill('RD1:broken');
  await page.locator('[data-import]').click();
  await expect(page.locator('[data-code-error]')).toHaveText('此分享码无效。');
  expect(await savedRun(page)).toEqual(after);
  await page.locator('[data-code]').fill(code);
  await page.locator('[data-import]').click();
  await expect(page.locator('main')).toHaveAttribute('data-screen','combat');
  expect(await savedRun(page)).toEqual(after);
  await expect(page.locator('[data-unit="hero"]')).toHaveAttribute('data-hp',String(getHero(after.combat!).hp));
});

async function openBranch(page: Page, type: 'shop'|'event', seed = 167): Promise<RunState> {
  const map = firstBranch(seed);
  await page.goto('/');
  await restore(page,shareRun(map));
  await expect(page.locator('[data-node]:enabled')).toHaveCount(availableNodes(map).length);
  await expect(page.locator(`[data-node="${map.nodeId}"]`)).toBeDisabled();
  await page.locator(`[data-room-type="${type}"]:enabled`).click();
  await expect(page.locator('main')).toHaveAttribute('data-screen',type);
  return savedRun(page);
}

test('shop card and relic purchases deduct the shown prices and stock survives reopening', async ({ page }) => {
  const shop = await openBranch(page,'shop');
  const wares = shop.shop!.offers;
  const card = wares.filter(o=>o.kind==='card').sort((a,b)=>a.price-b.price)[0];
  const relic = wares.find(o=>o.kind==='relic')!;
  const button = (id:string)=>page.locator(`[data-buy="${id}"]`);
  await expect(button(card.id)).toContainText(String(card.price));
  await button(card.id).click();
  let bought = await savedRun(page);
  expect(bought.gold).toBe(shop.gold-card.price);
  expect(bought.deck.at(-1)).toEqual(card.card);
  await expect(button(card.id)).toHaveText('售罄');
  await page.reload();
  await expect(button(card.id)).toBeDisabled();
  expect(await savedRun(page)).toEqual(bought);
  expect(bought.gold).toBeGreaterThanOrEqual(relic.price);
  await button(relic.id).click();
  bought = await savedRun(page);
  expect(bought.relics).toContain(relic.relic);
  expect(bought.gold).toBe(shop.gold-card.price-relic.price);
  await expect(page.locator('.run-bar')).toContainText(bought.gold + ' 金币');
  await page.locator('.relic-bar summary').click();
  await expect(page.locator('.relic-bar')).toContainText(relicCatalog.get(relic.relic!)!.name.zh);
  await expect(button(relic.id)).toBeDisabled();
  await fits(page);
  await page.locator('[data-leave]').click();
  await expect(page.locator('main')).toHaveAttribute('data-screen','map');
  expect((await savedRun(page)).deck).toEqual(bought.deck);
});

test('shop services imprint and remove the selected permanent card instances', async ({ page }) => {
  const shop = await openBranch(page,'shop');
  const imprint = shop.shop!.offers.find(o=>o.kind==='imprint')!;
  const removal = shop.shop!.offers.find(o=>o.kind==='remove')!;
  const index = shop.deck.findIndex((c,i)=>i>0 && canImprint(c,imprint.sigil!));
  expect(index).toBeGreaterThan(0);
  await page.locator('[data-service="imprint"]').selectOption(String(index));
  await page.locator('[data-buy="imprint"]').click();
  const engraved = await savedRun(page);
  expect(engraved.deck[index].sigils).toEqual([...shop.deck[index].sigils,imprint.sigil]);
  expect(engraved.deck[0]).toEqual(shop.deck[0]);
  const cut = engraved.deck.length-1;
  await page.locator('[data-service="remove"]').selectOption(String(cut));
  await page.locator('[data-buy="remove"]').click();
  const result = await savedRun(page);
  expect(result.deck).toEqual(engraved.deck.slice(0,cut));
  expect(result.gold).toBe(shop.gold-imprint.price-removal.price);
  await expect(page.locator('[data-buy="imprint"]')).toHaveText('售罄');
  await expect(page.locator('[data-buy="remove"]')).toBeDisabled();
  await page.reload();
  expect(await savedRun(page)).toEqual(result);
  await page.locator('[data-leave]').click();
  await expect(page.locator('main')).toHaveAttribute('data-screen','map');
});

test('event choice resolves its displayed risk and reward once and advances the branch', async ({ page }) => {
  const state = await openBranch(page,'event',221);
  const event = eventCatalog.get(state.eventId!)!;
  expect(event.id).toBe('salt');
  await expect(page.locator('.room-content h2')).toHaveText(event.name.zh);
  await expect(page.locator('[data-event="0"]')).toContainText(event.choices[0].description.zh);
  await page.reload();
  await expect(page.locator('main')).toHaveAttribute('data-screen','event');
  expect(await savedRun(page)).toEqual(state);
  const expected = deserializeRun(JSON.stringify(state))!;
  expect(resolveEvent(expected,0)).toBe(true);
  await page.locator('[data-event="0"]').click();
  await expect(page.locator('main')).toHaveAttribute('data-screen','map');
  const result = await savedRun(page);
  expect(result).toEqual(expected);
  expect(result.gold).toBe(state.gold+24);
  expect(result.hp).toBe(state.hp-4);
  await expect(page.locator(`[data-node="${state.nodeId}"]`)).toBeDisabled();
  await expect(page.locator('[data-node]:enabled')).toHaveCount(availableNodes(result).length);
  await fits(page);
});

function beforeGrandmasterFinisher() {
  const run = createRun(2654393344,'elementalist');
  let plays = 0;
  for (let step = 0; step < 1500; step++) {
    const action = nextBotAction(run,plays);
    const battle = run.combat;
    if (run.act === 3 && battle && action.kind === 'play' &&
        battle.units.some(u=>u.templateId==='astral-grandmaster' && u.hp>0)) {
      let winsBattle = false;
      const preview = previewCardPlay(battle,action.index,action.pos,next => { winsBattle = next.outcome==='victory'; });
      if (winsBattle && preview?.units.some(u=>u.id==='astral-grandmaster' && u.lethal)) {
        return { run, battle, action };
      }
    }
    if (!applyBotAction(run,action)) break;
    plays = action.kind==='play' ? plays+1 : 0;
  }
  throw new Error('Expected a legal killing card against the Act III boss on the fixed winning route');
}

test('a keyboard finisher defeats the Act III boss, records a victory and unlocks A1 for its hero only', async ({page}) => {
  const {run,battle,action} = beforeGrandmasterFinisher();
  expect(run.visited).toHaveLength(36);
  await page.goto('/');
  await restore(page,shareRun(run));
  await expect(page.locator('.enemy-row[data-inspect="astral-grandmaster"]')).toContainText('星穹织弈者');
  const target = validTargets(battle,action.index).findIndex(p=>p.x===action.pos.x && p.y===action.pos.y);
  expect(target).toBeGreaterThanOrEqual(0);
  await page.keyboard.press(String(action.index+1));
  for (let i=0; i<target; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator('.aim-readout')).toContainText('斩杀');
  await expect(page.locator('.tile.aim')).toHaveAttribute('data-cell',String(action.pos.x+action.pos.y*5));
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toHaveAttribute('data-screen','reward');
  await page.locator('[data-reward="skip"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.encounter-head h1')).toHaveText('三幕凯旋');
  expect((await savedRun(page)).phase).toBe('victory');
  await page.reload();
  await page.locator('.room-content [data-home]').click();
  await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-tab="history"]').click();
  const rows = page.locator('.ledger tbody tr');
  await expect(rows).toHaveCount(1);
  await expect(rows.locator('td').nth(0)).toHaveText(String(run.seed));
  await expect(rows.locator('td').nth(1)).toContainText('元素织者');
  await expect(rows.locator('td').nth(1)).toContainText('进阶 0');
  await expect(rows.locator('td').nth(2)).toHaveText('胜利');
  await expect(rows.locator('td').nth(3)).toHaveText('第3幕 · 36 房间');
  await page.keyboard.press('Escape');

  await page.locator('[data-new]').click();
  const levels = page.locator('[data-ascension]');
  for (const hero of heroes) {
    await page.locator('label.hero-choice').filter({has:page.locator(`[data-hero="${hero.id}"]`)}).click();
    const unlocked = hero.id==='elementalist' ? 1 : 0;
    await expect(levels.locator('option:enabled')).toHaveCount(unlocked+1);
    await expect(levels.locator(`option[value="${unlocked+1}"]`)).toBeDisabled();
    if (unlocked) {
      await levels.selectOption('1');
      await expect(levels).toHaveValue('1');
    }
  }
});
