import { expect,test,type Page } from './fixtures';
import { activate } from './combatInput';
import { restore,savedRun } from './runHelpers';
import { applyBotAction,nextBotAction } from '../src/engine/ai/bot';
import { availableNodes,createRun,type RunState } from '../src/engine/run/runState';
import { shareRun } from '../src/engine/run/serialization';
import { canFuse,fuseCards } from '../src/engine/cards/fusion';
import { cardRulesText } from '../src/ui/cardRules';

type Room = 'forge'|'shop'|'event'|'campfire'|'treasure';

function checkpoint(ready:(r:RunState)=>boolean) {
  const run=createRun(14);
  let plays=0;
  for(let n=0;n<320;n++){
    if(ready(run)) return run;
    const action=nextBotAction(run,plays);
    if(action.kind==='done'||!applyBotAction(run,action)) break;
    if(action.kind==='play') plays++;
    else if(action.kind!=='step') plays=0;
  }
  throw Error('No reachable room on seed 14');
}

async function visit(page:Page,room:Room) {
  const run=checkpoint(r=>(room!=='forge'||r.act===2) && availableNodes(r).some(n=>n.type===room));
  await restore(page,shareRun(run));
  await activate(page.locator('[data-room-type="'+room+'"]:enabled').first(),false);
  await expect(page.locator('main')).toHaveAttribute('data-screen',room);
  return run;
}

// Check the painted surface including clipping by ancestors. A scrollable child may itself
// fit the viewport while a button or stat is still below the bottom edge of that child.
async function onScreen(page:Page,selector:string) {
  const elements=page.locator(selector);
  expect(await elements.count(),selector).toBeGreaterThan(0);
  const missing=await elements.evaluateAll(nodes=>nodes.flatMap(node=>{
    const r=node.getBoundingClientRect();
    let top=0,left=0,bottom=innerHeight,right=document.documentElement.clientWidth;
    for(let p=node.parentElement;p;p=p.parentElement){
      const s=getComputedStyle(p),bounds=p.getBoundingClientRect();
      if(/auto|scroll|hidden|clip/.test(s.overflowY)){top=Math.max(top,bounds.top);bottom=Math.min(bottom,bounds.bottom);}
      if(/auto|scroll|hidden|clip/.test(s.overflowX)){left=Math.max(left,bounds.left);right=Math.min(right,bounds.right);}
    }
    const hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
    return r.height>0 && r.width>0 && r.top>=top-1 && r.bottom<=bottom+1 && r.left>=left-1 && r.right<=right+1
      && hit && node.contains(hit)?[]:[node.outerHTML.split('>')[0]+' ('+r.top.toFixed(1)+'–'+r.bottom.toFixed(1)+')'];
  }));
  expect(missing,selector).toEqual([]);
  expect(await page.evaluate(()=>({offset:scrollY,overflow:document.documentElement.scrollHeight-innerHeight}))).toEqual({offset:0,overflow:0});
}

test('精英奖励的三张牌、符石、秘钥和跳过按钮在首屏内领取',async({page})=>{
  const run=checkpoint(r=>r.phase==='reward' && !!r.reward?.relic && !!r.reward.charm);
  await page.goto('/');await restore(page,shareRun(run));
  await expect(page.locator('[data-reward]:not([data-reward="skip"])')).toHaveCount(3);
  const choices='.loot-extras>p,[data-reward-charm],[data-claim-charm],[data-key="red"],[data-reward]';
  await onScreen(page,choices);
  await activate(page.locator('[data-lang]'),false);await onScreen(page,choices);
  await activate(page.locator('[data-claim-charm]'),false);
  await activate(page.locator('[data-key="red"]'),false);
  await onScreen(page,'[data-reward]');
  await activate(page.locator('[data-reward="0"]'),false);
  const result=await savedRun(page);
  expect(result.phase).toBe('map');expect(result.keys).toContain('red');expect(result.belt).toContain(run.reward!.charm);
  expect(result.deck).toHaveLength(run.deck.length+1);
});

test('远古熔炉在一屏内比较结算、精炼和成品并用键盘锻造',async({page})=>{
  await page.goto('/');const run=await visit(page,'forge');
  const controls='[data-forge-mode],[data-forge-input],[data-forge-swap],[data-refinement],.forge-review,.forge-preview,[data-forge-confirm],[data-leave]';
  for(const selector of [controls,'[data-forge-fact],[data-forge-tactic],[data-forge-result],.forge-preview [data-card-body]']) await onScreen(page,selector);
  const orders=await page.locator('[data-forge-order]').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
  expect(orders).toHaveLength(2);expect(orders[0].right).toBeLessThanOrEqual(orders[1].left+1);
  const pairs=run.deck.flatMap((base,a)=>run.deck.flatMap((catalyst,b)=>{
    if(a===b || !canFuse(base,catalyst)) return [];
    return [{a,b,rules:cardRulesText(fuseCards(base,catalyst,'power'),'en')}];
  })).sort((a,b)=>b.rules.length-a.rules.length);
  const {a,b,rules}=pairs[0];
  await activate(page.locator('[data-lang]'),false);
  await page.locator('[data-forge-input="base"]').selectOption(String(a));
  await page.locator('[data-forge-input="catalyst"]').selectOption(String(b));
  const result=page.locator('.forge-preview [data-card-body]');
  await expect(result).toHaveText(rules);
  await onScreen(page,controls);
  const review=page.locator('.forge-review');
  await review.focus();await review.press('End');
  await expect(review).toBeFocused();await onScreen(page,'[data-forge-confirm]');
  const product=await page.locator('[data-forge-result]').innerText();
  await activate(page.locator('[data-forge-confirm]'),false);
  expect((await savedRun(page)).deck.some(c=>c.fusedFrom && c.name.en===product)).toBe(true);
});

test('商店、奇遇、营地与宝箱的所有选择可见并能当场完成',async({page})=>{
  await page.goto('/');
  for(const room of ['shop','event','campfire','treasure'] as const){
    await visit(page,room);
    const selector={shop:'[data-service],[data-buy],[data-leave]',event:'[data-event]',
      campfire:'[data-rest],[data-service],[data-upgrade],[data-key],[data-forge-result],[data-forge-confirm],[data-leave]',
      treasure:'[data-key="blue"],[data-leave]'}[room];
    await onScreen(page,selector);
    if(room==='shop'){
      const offer=page.locator('[data-buy]:enabled').first(),id=await offer.getAttribute('data-buy');
      await activate(offer,false);
      expect((await savedRun(page)).shop!.offers.find(o=>o.id===id)?.sold).toBe(true);
    }
    const action={shop:'[data-leave]',event:'[data-event]:enabled',campfire:'[data-rest]',treasure:'[data-leave]'}[room];
    await activate(page.locator(action).first(),false);
    await expect(page.locator('main')).not.toHaveAttribute('data-screen',room);
  }
});
