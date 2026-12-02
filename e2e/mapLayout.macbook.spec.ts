import {test,expect,type Page} from './fixtures';
import {restore} from './runHelpers';
import {createRun,availableNodes} from '../src/engine/run/runState';
import {shareRun} from '../src/engine/run/serialization';
import {applyBotAction,nextBotAction} from '../src/engine/ai/bot';

function finalCamp(){
  const run=createRun(14);
  let plays=0;
  for(let i=0;i<1600;i++){
    if(run.phase==='map' && run.hp<run.maxHp && availableNodes(run).some(n=>n.row===10 && n.type==='campfire')) return run;
    const action=nextBotAction(run,plays);
    if(!applyBotAction(run,action)) break;
    if(action.kind==='play') plays++;
    else if(action.kind!=='step') plays=0;
  }
  throw Error('Could not reach the last camp');
}
async function centered(page:Page){
  const chart=page.locator('.chart-scroll');
  await expect(chart.locator('[data-map-anchor]:enabled')).toHaveCount(1);
  await expect.poll(()=>chart.evaluate(el=>{
    const view=el.getBoundingClientRect(),node=el.querySelector('[data-map-anchor]')!.getBoundingClientRect();
    return Math.max(Math.abs(node.x+node.width/2-view.x-el.clientLeft-el.clientWidth/2),
      Math.abs(node.y+node.height/2-view.y-el.clientTop-el.clientHeight/2));
  })).toBeLessThanOrEqual(1);
  for(const node of await chart.locator(':enabled').all()) await expect(node).toBeInViewport({ratio:1});
  expect(await page.evaluate(()=>[window.scrollY,document.documentElement.scrollHeight-innerHeight])).toEqual([0,0]);
}
test('星图首层、营地回图与最终首领层都在滚动容器正中央',async({page})=>{
  await page.goto('/');
  await restore(page,shareRun(createRun(14)));
  await centered(page);
  await expect(page.locator('[data-map-anchor]')).toBeFocused();
  await restore(page,shareRun(finalCamp()));
  await centered(page);
  const chart=page.locator('.chart-scroll');
  expect(await chart.evaluate(el=>el.scrollLeft)).toBeGreaterThan(500);
  await page.locator('[data-room-type="campfire"]:enabled').first().click();
  await page.locator('[data-rest]').click();
  await centered(page);
  await expect(page.locator('[data-map-anchor]')).toHaveAttribute('data-room-type','boss');
  await expect(page.locator('[data-room-receipt] button')).toBeFocused();
  await page.reload();
  await centered(page);
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toHaveAttribute('data-screen','combat');
  expect(await page.evaluate(()=>window.scrollY)).toBe(0);
});
test('平移查看路线时切换语言或查看牌组保留位置，调整窗口后重新居中',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await restore(page,shareRun(finalCamp()));
  const chart=page.locator('.chart-scroll');
  await centered(page);
  const manual=await chart.evaluate(el=>{el.scrollTo(180,35);return [el.scrollLeft,el.scrollTop];});
  await page.locator('[data-lang]').click();
  expect(await chart.evaluate(el=>[el.scrollLeft,el.scrollTop])).toEqual(manual);
  await page.keyboard.press('u');await page.keyboard.press('Escape');
  expect(await chart.evaluate(el=>[el.scrollLeft,el.scrollTop])).toEqual(manual);
  const initial=page.viewportSize()!;
  await page.setViewportSize({width:initial.width-125,height:initial.height-45});
  await centered(page);
});
