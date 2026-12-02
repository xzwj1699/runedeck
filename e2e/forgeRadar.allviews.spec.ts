import {expect,test,type Page,type Locator} from './fixtures';
import {firstBranch,restore,savedRun} from './runHelpers';
import {onScreen} from './roomGeometry';
import {shareRun} from '../src/engine/run/serialization';
import {fuseCards} from '../src/engine/cards/fusion';
import {scanResonances} from '../src/engine/cards/resonanceRadar';
import type {ResonanceId} from '../src/engine/cards/resonances';
import {cardRulesText} from '../src/ui/cardRules';

async function activate(control:Locator,touch:boolean) {
  if(touch) await control.tap();else await control.press('Enter');
}

async function findPair(page:Page,touch:boolean,group:ResonanceId,a:number,b:number) {
  const bar=page.locator('[data-forge-radar]');
  await activate(bar.locator('[data-radar-kind="'+group+'"]'),touch);
  const pair=bar.locator('.radar-pair[data-radar-pick="'+a+':'+b+'"]');
  for(let pageIndex=0;pageIndex<16;pageIndex++){
    if(await pair.count()){
      await activate(pair,touch);
      await expect(pair).toHaveAttribute('aria-pressed','true');
      await expect(pair).toBeFocused();
      return;
    }
    await activate(bar.getByRole('button',{name:'下一页配方'}),touch);
  }
  throw new Error('Ordered starter recipe did not appear in the resonance radar');
}

test('雷达扫描整副牌、选中有序材料并锻造预览中的成品',async({page,isMobile})=>{
  const branch=firstBranch(14);
  await page.goto('/');await restore(page,shareRun(branch));
  await activate(page.locator('[data-room-type=forge]:enabled').first(),isMobile);
  const initial=await savedRun(page),deck=initial.deck,scan=scanResonances(deck);
  const bar=page.locator('[data-forge-radar]'),base=page.locator('[data-forge-input=base]'),catalyst=page.locator('[data-forge-input=catalyst]');
  await expect(bar.locator('[data-radar-kind]')).toHaveCount(scan.groups.length);
  await expect(bar.locator('[data-radar-count]')).toHaveText(scan.groups.length+'/14 · '+scan.total+' 组');
  const a=deck.findIndex(c=>c.id==='pull'),b=deck.findIndex(c=>c.id==='shove');
  await findPair(page,isMobile,'hook-execution',a,b);
  await expect(base).toHaveValue(String(a));await expect(catalyst).toHaveValue(String(b));
  await expect(catalyst.locator('option:checked')).toContainText('✨ 锁喉处决');
  await expect(catalyst.locator('option[value="'+a+'"]')).toBeDisabled();
  expect((await savedRun(page)).deck).toEqual(initial.deck);
  await findPair(page,isMobile,'shadow-step',b,a);
  const output=fuseCards(deck[b],deck[a],'power');
  await expect(base).toHaveValue(String(b));await expect(catalyst).toHaveValue(String(a));
  await expect(catalyst.locator('option:checked')).toContainText('✨ 幻影折跃');
  const selected=bar.locator('.radar-pair[aria-pressed=true]');
  await expect(selected).toBeInViewport({ratio:1});
  await expect(page.locator('.forge-preview [data-card-body]')).toHaveText(cardRulesText(output,'zh'));
  await activate(page.locator('[data-lang]'),isMobile);
  await expect(bar).toContainText('Resonance radar');
  await expect(catalyst.locator('option:checked')).toContainText('✨ Phantom Fold');
  if(!isMobile) {
    await onScreen(page,'[data-forge-radar],[data-forge-input],[data-forge-swap],[data-refinement],[data-forge-order],.forge-preview,[data-forge-confirm],[data-leave]');
    expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight)).toBe(true);
  }
  await activate(page.locator('[data-forge-confirm]'),isMobile);
  const forged=await savedRun(page);
  expect(forged.deck).toContainEqual(output);
  expect(forged.deck).toHaveLength(initial.deck.length-1);
  await expect(page.locator('[data-forge-radar]')).toHaveCount(0);
});
