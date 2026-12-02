import { test,expect } from './fixtures';
import { activate,submitCombatInput } from './combatInput';
import { firstBranch,restore,savedRun } from './runHelpers';
import { availableNodes } from '../src/engine/run/runState';
import { shareRun } from '../src/engine/run/serialization';
import { charmTargets,previewCharmUse } from '../src/engine/charms/actions';
import { applyCombatInput } from '../src/engine/combat/input';
import { cloneCombat } from '../src/engine/combat/state';

/** Reachable shop followed by a fight on the same map branch. Both rooms are entered in Chrome. */
function shopRoute() {
  const map=firstBranch(33);
  const shop=availableNodes(map).find(node=>node.type==='shop')!;
  const fight=map.map.find(node=>node.type==='battle' && shop.next.includes(node.id))!;
  return {code:shareRun(map),shop:shop.id,fight:fight.id,charm:'tidal-stone' as const};
}

test('商店购石、刷新、预览与实战腰带结算一致',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  const route=shopRoute();
  await page.goto('/');
  await restore(page,route.code);
  await activate(page.locator('[data-node="'+route.shop+'"]'),touch);
  const price=(await savedRun(page)).shop!.offers.find(o=>o.charm===route.charm)!.price;
  const before=await savedRun(page);
  await activate(page.locator('[data-buy-charm="'+route.charm+'"]'),touch);
  const bought=await savedRun(page);
  expect(bought.gold).toBe(before.gold-price);
  const slot=bought.belt!.length-1;
  expect(bought.belt![slot]).toBe(route.charm);
  await page.reload();
  await expect(page.locator('[data-buy-charm="'+route.charm+'"]')).toBeDisabled();
  await activate(page.locator('[data-leave]'),touch);
  await activate(page.locator('[data-node="'+route.fight+'"]'),touch);
  const start=(await savedRun(page)).combat!;
  const pos=charmTargets(start,slot)[0];
  const preview=previewCharmUse(start,slot,pos)!;
  const target=page.locator('[data-cell="'+(pos.x+pos.y*5)+'"]');
  const stone=page.locator('[data-charm-slot="'+slot+'"]');
  if(touch) {await stone.tap();await target.tap();}
  else {
    await page.keyboard.press('F'+(slot+1));
    await expect(target).toHaveClass(/\baim\b/);
    await page.keyboard.press('Escape');
    await page.keyboard.press('c');
    for(let i=0;i<slot;i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
  }
  await expect(target).toHaveClass(/\baim\b/);
  expect((await savedRun(page)).combat).toEqual(start);
  await expect(page.locator('.aim-readout')).toContainText('推浪石');
  const wounded=preview.units.filter(u=>u.hpDelta<0);
  expect(wounded.length).toBeGreaterThan(0);
  for(const delta of wounded) {
    const cell=page.locator('[data-cell="'+(delta.from.x+delta.from.y*5)+'"]');
    const hp=start.units.find(unit=>unit.id===delta.id)!.hp;
    await expect(cell.locator('[data-vital-stripe="hp"]')).toHaveAttribute('data-after',String(hp+delta.hpDelta));
  }
  const expected=cloneCombat(start);
  expect(applyCombatInput(expected,{kind:'charm',slot,charmId:route.charm,pos})).toBe(true);
  expect(expected.outcome).toBe('active');
  if(touch) await target.tap();else await page.keyboard.press('Enter');
  expect((await savedRun(page)).combat).toEqual(expected);
  await expect(page.locator('[data-combo-count="1"]')).toContainText('COMBO ×1');
  await page.reload();
  expect((await savedRun(page)).combat).toEqual(expected);
  const foe=expected.units.find(u=>u.id===wounded[0].id)!;
  const hp=page.locator('[data-unit="'+foe.id+'"] [data-hp-bar]');
  const block=page.locator('[data-unit="hero"] [data-block-bar]');
  await expect(hp).toHaveAttribute('data-current',String(foe.hp));
  await expect(block).toHaveAttribute('data-current','6');
  await expect(page.locator('[data-charm-id="'+route.charm+'"]')).toHaveCount(0);
  await submitCombatInput(page,{kind:'reset'},touch);
  await expect(page.locator('[data-combo-count]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-turn-reset]')).toBeDisabled();
  await expect(stone).toHaveAttribute('data-charm-id',route.charm);
  await expect(hp).toHaveAttribute('data-current',String(start.units.find(u=>u.id===foe.id)!.hp));
  await expect(block).toHaveAttribute('data-current','0');
  await submitCombatInput(page,{kind:'charm',slot,charmId:route.charm,pos},touch);
  await expect(page.locator('[data-combo-count="1"]')).toContainText('COMBO ×1');
  await expect(hp).toHaveAttribute('data-current',String(foe.hp));
  await expect(block).toHaveAttribute('data-current','6');
  expect((await savedRun(page)).combat?.log).toEqual(expected.log);
  await activate(page.locator('[data-open-codex]'),touch);
  await page.locator('[data-codex-category]').selectOption('charm');
  await expect(page.locator('[data-entry]')).toHaveCount(20);
  await expect(page.locator('[data-entry="charm:tidal-stone"] summary')).toContainText('已发现');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('满带商店弃石腾格，战中丢弃可用本回合回溯恢复',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  const map=firstBranch(33),route=shopRoute();
  map.belt=['energy-stone','aegis-stone','insight-stone'];
  await page.goto('/');
  await restore(page,shareRun(map));
  await activate(page.locator('[data-node="'+route.shop+'"]'),touch);
  const buy=page.locator('[data-buy-charm="tidal-stone"]');
  await expect(buy).toBeDisabled();
  await expect(page.locator('[data-belt-full]').first()).toBeVisible();
  await activate(page.locator('[data-charm-discard="1"]'),touch);
  await expect(buy).toBeEnabled();
  await activate(buy,touch);
  const belt=['energy-stone','insight-stone','tidal-stone'];
  expect((await savedRun(page)).belt).toEqual(belt);
  await activate(page.locator('[data-leave]'),touch);
  await activate(page.locator('[data-node="'+route.fight+'"]'),touch);
  await activate(page.locator('[data-charm-discard="0"]'),touch);
  expect((await savedRun(page)).combat?.belt).toEqual(belt.slice(1));
  if(touch) await page.locator('[data-turn-reset]').tap();else await page.keyboard.press('z');
  await page.reload();
  expect((await savedRun(page)).combat?.belt).toEqual(belt);
  await expect(page.locator('[data-turn-reset]')).toBeDisabled();
});
