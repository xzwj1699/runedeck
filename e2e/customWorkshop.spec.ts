import { continueBattle } from './combatInput';
import { test,expect,type Page } from './fixtures';
import { activate,submitCombatInput } from './combatInput';
import { restore } from './runHelpers';
import { createRun } from '../src/engine/run/runState';
import { deserializeRun,shareRun } from '../src/engine/run/serialization';

async function customRun(page:Page) {
  const raw=await page.evaluate(()=>localStorage.getItem('runedeck.custom.v1'));
  const run=deserializeRun(raw??'');
  if(!run?.custom) throw new Error('No persisted custom expedition');
  return run;
}

test('自定义变律开局码跨刷新复现，混池商店与标准档独立',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  await restore(page,shareRun(createRun(16,'vanguard')));
  const standard=await page.evaluate(()=>localStorage.getItem('runedeck.run.v1'));
  const profile=await page.evaluate(()=>localStorage.getItem('runedeck.profile.v1'));
  await activate(page.locator('[data-home]'),touch);
  await activate(page.locator('[data-custom]'),touch);
  await expect(page.locator('[data-custom-rule]')).toHaveCount(15);
  await page.locator('[data-custom-seed]').fill('42');
  await page.locator('[data-custom-hero]').selectOption('chronoblade');
  for(const id of ['mixed-deck','opening-forge','deep-hand','endless-steps','twin-heirlooms']){
    const control=page.locator('[data-custom-rule="'+id+'"]');
    if(touch) await control.tap();else {await control.focus();await page.keyboard.press('Space');}
    await expect(control).toBeChecked();
  }
  await activate(page.locator('[data-custom-export]'),touch);
  const code=await page.locator('[data-custom-code]').inputValue();
  expect(code).toMatch(/^RC1:/);
  await page.reload();
  await expect(page.locator('[data-custom-code]')).toHaveValue(code);
  await page.locator('[data-custom-code]').fill('RC1:invalid');
  await activate(page.locator('[data-custom-import]'),touch);
  await expect(page.locator('[data-custom-error]')).toContainText('无效');
  await page.locator('[data-custom-code]').fill(code);
  await activate(page.locator('[data-custom-import]'),touch);
  await activate(page.locator('[data-custom-start]'),touch);
  let run=await customRun(page);
  expect(run.seed).toBe(42);expect(run.hero).toBe('chronoblade');
  expect(run.relics).toHaveLength(3);expect(run.custom).toHaveLength(5);
  if(run.phase==='map') await activate(page.locator('[data-node]:enabled').first(),touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','forge');
  await activate(page.locator('[data-leave]'),touch);
  await page.reload();
  run=await customRun(page);
  const here=run.map.find(n=>n.id===run.nodeId)!;
  const shop=run.map.find(n=>n.type==='shop' && here.next.includes(n.id))!;
  await activate(page.locator('[data-node="'+shop.id+'"]'),touch);
  const foreign=(await customRun(page)).shop!.offers.find(o=>o.card && !['neutral','chronoblade'].includes(o.card.hero))!.card!;
  await expect(page.getByRole('heading',{name:foreign.name.zh,exact:true})).toBeVisible();
  await activate(page.locator('[data-home]'),touch);
  await expect(page.locator('[data-continue]')).toBeVisible();await expect(page.locator('[data-custom-continue]')).toBeVisible();
  await activate(page.locator('[data-custom-continue]'),touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','shop');
  expect(await page.evaluate(()=>localStorage.getItem('runedeck.run.v1'))).toBe(standard);
  expect(await page.evaluate(()=>localStorage.getItem('runedeck.profile.v1'))).toBe(profile);
});

test('工坊编辑棋盘、意图和手牌，验题后导出 RP1 并导入试玩',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  await activate(page.locator('[data-puzzles]'),touch);
  await activate(page.locator('[data-workshop]'),touch);
  await expect(page.locator('[data-ws-cell]')).toHaveCount(15);
  await activate(page.locator('[data-ws-cell="5"]'),touch);
  await activate(page.locator('[data-ws-place-hero]'),touch);
  await activate(page.locator('[data-ws-cell="6"]'),touch);
  await activate(page.locator('[data-ws-place-hero]'),touch);
  await activate(page.locator('[data-ws-cell="8"]'),touch);
  await activate(page.locator('[data-ws-remove-enemy]'),touch);
  await activate(page.locator('[data-ws-place-enemy]'),touch);
  await page.locator('[data-ws-intent]').selectOption('1');
  await page.locator('[data-ws-hp]').fill('6');
  await page.locator('[data-ws-hp]').press('Tab');
  await page.locator('[data-ws-direction]').selectOption('up');
  await activate(page.locator('[data-ws-cell="0"]'),touch);
  await page.locator('[data-ws-terrain]').selectOption('SPIKE');
  await page.locator('[data-ws-energy]').fill('2');
  await page.locator('[data-ws-card]').selectOption('guard');
  await activate(page.locator('[data-ws-add-card]'),touch);
  await activate(page.locator('[data-ws-verify]'),touch);
  await expect(page.locator('[data-ws-status="solved"]')).toBeVisible();
  await expect(page.locator('[data-ws-minimum="2"]')).toBeVisible();
  await activate(page.locator('[data-ws-export]'),touch);
  const code=await page.locator('[data-ws-code]').inputValue();expect(code).toMatch(/^RP1:/);
  await page.locator('[data-ws-code]').fill(code);
  await activate(page.locator('[data-ws-import]'),touch);
  await expect(page.locator('[data-cell="0"]')).toHaveAttribute('data-terrain','SPIKE');
  await expect(page.locator('[data-cell="8"] [data-hp-bar]')).toHaveAttribute('data-current','6');
  await submitCombatInput(page,{kind:'step',pos:{x:2,y:1}},touch);
  await submitCombatInput(page,{kind:'play',index:0,cardId:'strike',pos:{x:3,y:1}},touch);
  await continueBattle(page,touch);
  await expect(page.locator('[data-ws-result="won"]')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
