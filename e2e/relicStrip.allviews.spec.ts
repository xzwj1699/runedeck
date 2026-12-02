import {expect,test,type Page} from './fixtures';
import {activate,submitCombatInput} from './combatInput';
import {restore,savedRun} from './runHelpers';
import {createRun,type RunState} from '../src/engine/run/runState';
import {shareRun} from '../src/engine/run/serialization';
import {applyBotAction,nextBotAction} from '../src/engine/ai/bot';

function checkpoint(seed:number,ready:(run:RunState)=>boolean){
  const run=createRun(seed,'elementalist');
  let plays=0;
  for(let n=0;n<2400;n++){
    if(ready(run))return run;
    const action=nextBotAction(run,plays);
    if(action.kind==='done'||!applyBotAction(run,action))break;
    if(action.kind==='play')plays++;else if(action.kind!=='step')plays=0;
  }
  throw Error('No matching relic and encounter on seed '+seed);
}
async function readBadge(page:Page,id:string,touch:boolean){
  const button=page.locator(`[data-relic-badge="${id}"]`);
  if(touch)await button.tap();else await button.focus();
  return page.locator(`[data-relic-tip][data-relic-for="${id}"]`);
}

test('a real collision spends the bracer once, persists through reload, and the tactical reset restores its current charge',async({page,isMobile})=>{
  await page.goto('/');await page.locator('[data-seed]').fill('9');
  await activate(page.locator('[data-new]'),isMobile);await activate(page.locator('[data-start]'),isMobile);
  const badge=page.locator('[data-relic-badge="iron-bracer"]');
  await expect(badge.locator('[data-relic-art="iron-bracer"]')).toBeVisible();
  await expect(badge).toHaveAttribute('data-relic-state','owned');
  await activate(page.locator('[data-node]:enabled').first(),isMobile);
  await expect(badge).toHaveAttribute('data-relic-state','ready');
  await expect(badge.locator('[data-relic-counter]')).toHaveText('0/1');
  if(!isMobile){
    await badge.hover();await expect(page.locator('[data-relic-tip]')).toContainText('本战待触发');
    await page.locator('[data-lang]').hover();
    await expect(page.locator('[data-relic-tip]')).toBeHidden();
  }
  await submitCombatInput(page,{kind:'step',pos:{x:2,y:1}},isMobile);
  await submitCombatInput(page,{kind:'play',index:1,cardId:'shove',pos:{x:3,y:1}},isMobile);
  await expect(badge).toHaveAttribute('data-relic-triggers','1');
  await expect(badge.locator('[data-relic-counter]')).toHaveText('1/1');
  const tip=await readBadge(page,'iron-bracer',isMobile);
  await expect(tip).toContainText('本战已触发');
  await expect(tip).toContainText('本战共触发 1 次');
  await page.reload();
  await expect(badge).toHaveAttribute('data-relic-state','spent');
  const log=(await savedRun(page)).combat!.log.filter(e=>e.kind==='relic'&&e.detail==='iron-bracer');
  expect(log).toHaveLength(1);
  await submitCombatInput(page,{kind:'reset'},isMobile);
  await expect(badge).toHaveAttribute('data-relic-state','ready');
  await expect(badge).toHaveAttribute('data-relic-triggers','0');
  await activate(page.locator('[data-lang]'),isMobile);
  await expect(await readBadge(page,'iron-bracer',isMobile)).toContainText('Ready this battle');
});

test('a late-game collection scrolls inside the HUD with independent focus, touch and localized inspection',async({page,isMobile})=>{
  const run=checkpoint(2654393344,r=>r.phase==='map'&&r.relics.length>=13);
  await page.goto('/');await restore(page,shareRun(run));
  const track=page.locator('[data-relic-track]'),badges=track.locator('[data-relic-badge]');
  await expect(badges).toHaveCount(run.relics.length);
  await expect(badges.locator('[data-relic-art]')).toHaveCount(run.relics.length);
  const geometry=()=>track.evaluate(el=>({total:el.scrollWidth,width:el.clientWidth,left:el.scrollLeft,page:document.documentElement.scrollWidth,viewport:innerWidth}));
  const initial=await geometry();
  expect(initial.total).toBeGreaterThan(initial.width+35);
  expect(initial.page).toBeLessThanOrEqual(initial.viewport);
  if(isMobile){
    const box=(await track.boundingBox())!,y=box.y+box.height/2;
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width-5,y}]});
    for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:box.x+box.width-5-(box.width-10)*i/6,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await expect.poll(async()=>(await geometry()).left).toBeGreaterThan(0);
  }else{
    await badges.first().focus();await page.keyboard.press('End');await expect(badges.last()).toBeFocused();
    await expect.poll(async()=>(await geometry()).left).toBeGreaterThan(0);
    await page.keyboard.press('Home');await expect(badges.first()).toBeFocused();
  }
  const last=badges.last();
  await activate(last,isMobile);
  const tip=page.locator('[data-relic-tip]');
  await expect(tip).toBeVisible();
  await expect(tip).toHaveAttribute('data-relic-for',run.relics.at(-1)!);
  const label=await tip.locator('strong').innerText();
  await activate(page.locator('[data-lang]'),isMobile);
  await expect(tip).toBeVisible();await expect(tip.locator('strong')).not.toHaveText(label);
  await expect(tip.locator('small')).toHaveText('Owned');
  const rectangle=(await tip.boundingBox())!;
  expect(rectangle.x).toBeGreaterThanOrEqual(0);expect(rectangle.x+rectangle.width).toBeLessThanOrEqual(initial.viewport);
  if(isMobile)await page.locator('.encounter-head h1').tap();else await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
  const final=await geometry();
  expect(final.left).toBeGreaterThan(0);expect(final.page).toBeLessThanOrEqual(final.viewport);
});


test('the enemy closing frame shows a real end-of-turn relic trigger before the next player turn appears',async({page,isMobile})=>{
  const run=checkpoint(9,r=>r.phase==='combat'&&r.combat?.turn===1&&r.relics.includes('night-shell'));
  await page.goto('/');await restore(page,shareRun(run));
  const badge=page.locator('[data-relic-badge="night-shell"]');
  await expect(badge).toHaveAttribute('data-relic-triggers','0');
  const endButton=page.locator('[data-end]');
  await endButton.scrollIntoViewIfNeeded();
  await page.clock.install({time:new Date('2026-12-02T04:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-02T04:00:02Z'));
  if(isMobile){
    const box=(await endButton.boundingBox())!;
    await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  }else await page.keyboard.press('e');
  await expect(page.locator('[data-enemy-beat="closing"]')).toBeVisible();
  await expect(page.locator('.turn b')).toHaveText('01');
  await expect(badge).toHaveAttribute('data-relic-triggers','1');
  await expect(badge.locator('[data-relic-counter]')).toHaveText('×1');
  const committed=await savedRun(page);
  expect(committed.combat!.log.filter(e=>e.kind==='relic'&&e.detail==='night-shell')).toHaveLength(1);
  await page.clock.runFor(2000);
  await expect(page.locator('.turn b')).toHaveText('02');
  await expect(badge).toHaveAttribute('data-relic-triggers','1');
});
