import { test, expect, type Page } from './fixtures';
import { activate } from './combatInput';
import { restore } from './runHelpers';
import { nextBotAction, applyBotAction } from '../src/engine/ai/bot';
import { createCustomRun } from '../src/engine/run/custom';
import { createRun, availableNodes, type RunState } from '../src/engine/run/runState';
import { shareRun } from '../src/engine/run/serialization';
import { createPuzzleBattle } from '../src/engine/puzzles/catalog';
import { cardRulesText } from '../src/ui/cardRules';

test.use({ reducedMotion:'reduce' });

/** Generate imports from a real expedition. Browser controls enter each inspected room. */
function reach(run:RunState, ready:(run:RunState)=>boolean) {
  let plays=0;
  for(let i=0;i<1100;i++){
    if(ready(run)) return run;
    const action=nextBotAction(run,plays);
    if(action.kind==='done' || !applyBotAction(run,action)) break;
    if(action.kind==='play') plays++;
    else if(action.kind!=='step') plays=0;
  }
  throw new Error('The expedition did not reach the specified checkpoint');
}

async function enterRank(page:Page,rank:'elite'|'boss') {
  const run=reach(createRun(0,'elementalist'),r=>
    (rank==='elite' || r.act===2) && availableNodes(r).some(node=>node.type===rank));
  const node=availableNodes(run).find(n=>n.type===rank)!;
  await page.goto('/');
  await restore(page,shareRun(run));
  await activate(page.locator('[data-node="'+node.id+'"]'),false);
  await expect(page.locator('main')).toHaveAttribute('data-screen','combat');
}

/** Geometry is sampled together, before any Playwright action that could scroll a control into view. */
async function geometry(page:Page) {
  await expect(page.locator('[data-battle-table] .grid')).toBeVisible();
  return page.evaluate(()=>{
    const box=(el:Element)=>{
      const {x,y,width,height}=el.getBoundingClientRect();
      return {x,y,width,height};
    };
    const anchors=['.mast','.encounter-head','[data-charm-belt]','.grid','.battle-readouts',
      '.battle-layout>aside','[data-battle-hand]','.hand-cards','footer','[data-end]','[data-turn-reset]'];
    const table=Object.fromEntries(anchors.map(s=>{
      const element=document.querySelector(s);
      if(!element) throw new Error('Missing battle control '+s);
      return [s,box(element)];
    }));
    const tiles=[...document.querySelectorAll('[data-cell]')].map(box);
    const cards=[...document.querySelectorAll('[data-card]')].map(box);
    const hud=[...document.querySelectorAll('header.mast button,.run-bar,[data-charm-slot]')].map(box);
    const clipped=[...document.querySelectorAll('header.mast button,[data-charm-slot],[data-cell],[data-card],[data-turn-reset],[data-end]')].flatMap(el=>{
      const r=el.getBoundingClientRect();
      for(let p=el.parentElement;p;p=p.parentElement){
        const s=getComputedStyle(p),b=p.getBoundingClientRect();
        if((/hidden|auto|scroll|clip/.test(s.overflowX) && (r.left<b.left-.5 || r.right>b.right+.5)) ||
          (/hidden|auto|scroll|clip/.test(s.overflowY) && (r.top<b.top-.5 || r.bottom>b.bottom+.5)))
          return [el.outerHTML.slice(0,90)+' clipped by '+p.className];
      }
      return [];
    });
    return {table,tiles,cards,hud,clipped,scroll:scrollY,pageHeight:document.documentElement.scrollHeight,
      pageWidth:document.documentElement.scrollWidth,width:innerWidth,height:innerHeight};
  });
}

type Layout=Awaited<ReturnType<typeof geometry>>;

function singleScreen(layout:Layout) {
  expect(layout.scroll,'Window must start and stay at the top of the battle').toBe(0);
  expect(layout.pageHeight).toBeLessThanOrEqual(layout.height);
  expect(layout.pageWidth).toBeLessThanOrEqual(layout.width);
  expect(layout.tiles).toHaveLength(15);
  expect(layout.clipped).toEqual([]);
  expect(Math.min(...layout.tiles.map(tile=>tile.height))).toBeGreaterThanOrEqual(40);
  expect(new Set(layout.tiles.map(t=>t.x)).size).toBe(5);
  expect(new Set(layout.tiles.map(t=>t.y)).size).toBe(3);
  expect(layout.cards.length).toBeGreaterThan(0);
  for(const [index,card] of layout.cards.entries()){
    if(index) expect(card.x).toBeGreaterThanOrEqual(layout.cards[index-1].x+layout.cards[index-1].width-.5);
    // A raised active card may sit a few pixels above its neighbors.
    expect(Math.abs(card.y-layout.cards[0].y)).toBeLessThan(8);
  }
  for(const [name,box] of Object.entries({...layout.table,...Object.fromEntries(
    [...layout.tiles,...layout.cards,...layout.hud].map((b,i)=>['control '+i,b]))})){
    expect(Math.min(box.width,box.height),name+' has a visible box').toBeGreaterThan(0);
    expect(Math.min(box.x,box.y),name+' fits at the left and top').toBeGreaterThanOrEqual(-.5);
    expect(box.x+box.width,name+' fits at the right').toBeLessThanOrEqual(layout.width+.5);
    expect(box.y+box.height,name+' fits above the bottom').toBeLessThanOrEqual(layout.height+.5);
  }
}

async function unchanged(page:Page,baseline:Layout){
  const after=await geometry(page);
  singleScreen(after);
  expect(after.table,'Selecting or inspecting must move the board, hand, HUD and footer by exactly 0 CSS px').toEqual(baseline.table);
  expect(after.tiles).toEqual(baseline.tiles);
  expect(after.cards).toEqual(baseline.cards);
  expect(after.hud).toEqual(baseline.hud);
}

/** A Range per actual text fragment catches both wrapped final lines and clipped inline text. */
async function inspectLines(page:Page){
  const rows=await page.locator('.battle-readouts').evaluate(el=>{
    const viewport=el.getBoundingClientRect(), seen:string[]=[];
    for(const row of el.querySelectorAll('.aim-readout,.approach-hint,.threat-readout')){
      const walker=document.createTreeWalker(row,NodeFilter.SHOW_TEXT);
      for(let t=walker.nextNode();t;t=walker.nextNode()){
        if(!t.textContent?.trim()) continue;
        const range=document.createRange();
        range.selectNodeContents(t);
        const rects=[...range.getClientRects()];
        if(!rects.length) throw new Error('Invisible readout '+row.className);
        for(const r of rects){
          if(r.width<=0 || r.height<=0 || r.top<viewport.top || r.bottom>viewport.bottom ||
            r.left<viewport.left || r.right>viewport.right) throw new Error('Clipped readout '+row.className+': '+t.textContent);
        }
      }
      if(row.textContent?.trim()) seen.push(row.className);
    }
    return seen;
  });
  expect(rows).toEqual(['aim-readout','approach-hint','threat-readout']);
}

test('普通战的十五格、完整手牌与页脚同屏，双语三行预览逐个字行核对且零位移',async({page},info)=>{
  await page.goto('/');
  await page.locator('[data-seed]').fill('6');
  for(const s of ['[data-new]','[data-start]','[data-node]:enabled']) await activate(page.locator(s).first(),false);
  const toast=page.locator('.achievement-toast').filter({hasText:'第一步'});
  await expect(toast).toBeInViewport({ratio:1});
  const obscured=await toast.evaluate(el=>{
    const notice=el.getBoundingClientRect();
    return [...document.querySelectorAll('header.mast button,[data-charm-slot],[data-card],[data-end],[data-turn-reset]')].filter(button=>{
      const frame=button.getBoundingClientRect();
      return notice.left<frame.right && notice.right>frame.left && notice.top<frame.bottom && notice.bottom>frame.top;
    }).map(button=>button.getAttribute('data-card')??button.textContent);
  });
  expect(obscured,'A nonblocking toast must leave the header, belt, hand and turn buttons readable').toEqual([]);
  for(const lang of ['zh','en']){
    if(lang==='en') await activate(page.locator('[data-lang]'),false);
    const baseline=await geometry(page);
    singleScreen(baseline);
    await page.keyboard.press('2');
    await expect(page.locator('[data-card="1"]')).toHaveAttribute('aria-pressed','true');
    await page.locator('.enemy-row[data-inspect="arch-mason"]').focus();
    await expect(page.locator('.aim-readout')).toContainText(lang==='zh'?'超出射程':'Out of range');
    await expect(page.locator('.approach-hint')).toContainText('C2 → D2');
    await expect(page.locator('.threat-readout')).toContainText(lang==='zh'?'石柱':'blocking pillar');
    await inspectLines(page);
    await unchanged(page,baseline);
    if(lang==='en') await info.attach('ordinary-three-lines',{body:await page.screenshot(),contentType:'image/png'});
  }
});

test('精英战的多人意图可逐个聚焦，手牌与结束回合始终在视口内',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.addInitScript(()=>document.addEventListener('animationstart',event=>{
    if(event.animationName==='screen-arrival' && event.target instanceof HTMLElement && event.target.dataset.screen==='combat')
      event.target.getAnimations().find(effect=>effect instanceof CSSAnimation && effect.animationName===event.animationName)?.pause();
  }));
  await enterRank(page,'elite');
  await expect(page.locator('.encounter-head')).toContainText('精英战');
  // Sample the actual 200 ms CSS transition deterministically, including the nearly settled fractional pixel.
  const frames=await page.locator('main').evaluate(main=>{
    const animation=main.getAnimations().find(effect=>effect instanceof CSSAnimation && effect.animationName==='screen-arrival');
    if(!animation) throw new Error('Expected a combat arrival animation');
    const overflow=[0,100,199].map(ms=>{
      animation.currentTime=ms;
      return document.documentElement.scrollHeight-innerHeight;
    });
    animation.finish();
    return overflow;
  });
  expect(frames).toEqual([0,0,0]);
  const enemies=page.locator('.enemy-row');
  expect(await enemies.count()).toBeGreaterThan(1);
  const baseline=await geometry(page);
  singleScreen(baseline);
  const readout=page.locator('.threat-readout');
  await page.mouse.move(2,2);
  await enemies.first().focus();
  await expect(readout).toBeVisible();
  const bounds=await readout.boundingBox();
  await page.mouse.move(bounds!.x+8,bounds!.y+bounds!.height/2);
  await page.locator('[data-battle-sidebar]').focus();
  for(const enemy of await enemies.all()){
    await enemy.focus();
    // Let Chrome retarget the stationary pointer when the focused enemy reveals the readout.
    await page.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    await expect(enemy).toBeFocused();
    await expect(readout).toContainText(await enemy.locator('strong').innerText());
    await unchanged(page,baseline);
  }
});

test('多敌首领的法则和长战报可在右栏读完，局部滚动不会推走棋盘或手牌',async({page},info)=>{
  await enterRank(page,'boss');
  await activate(page.locator('[data-lang]'),false);
  const law=page.locator('[data-law-trigger]'),sidebar=page.locator('[data-battle-sidebar]');
  expect(await page.locator('.enemy-row').count()).toBeGreaterThan(2);
  await expect(law).toBeInViewport({ratio:1});
  await page.keyboard.press('e');
  await expect(page.locator('[data-enemy-summary]')).toBeVisible();
  const baseline=await geometry(page);
  singleScreen(baseline);
  await activate(law,false);
  await expect(law).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('[data-law-text]')).toContainText('Polarity');
  await expect(page.locator('[data-enemy-summary]')).toHaveAttribute('open','');
  const report=page.locator('[data-enemy-summary] li');
  expect(await report.count()).toBeGreaterThan(2);
  await sidebar.hover();
  const travel=await sidebar.evaluate(el=>el.scrollHeight-el.clientHeight);
  expect(travel,'The stress state must actually overflow its sidebar').toBeGreaterThan(12);
  await page.mouse.wheel(0,2000);
  await expect.poll(()=>sidebar.evaluate(el=>el.scrollTop)).toBeGreaterThanOrEqual(travel-1);
  await expect(report.last()).toBeInViewport({ratio:1});
  await page.mouse.wheel(0,-2000);
  await expect.poll(()=>sidebar.evaluate(el=>el.scrollTop)).toBe(0);
  await unchanged(page,baseline);
  await info.attach('boss-layout-measurements',{contentType:'application/json',body:JSON.stringify({
    viewport:[baseline.width,baseline.height],documentHeight:baseline.pageHeight,board:baseline.table['.grid'],
    cell:baseline.tiles[0],footer:baseline.table.footer,sidebarTravel:travel,
    turnReportLength:(await report.allTextContents()).join('').length,
  })});
  await info.attach('boss-expanded-rail',{body:await page.screenshot(),contentType:'image/png'});
});

test('大师残局展示完整融合卡文、射程、印记与共鸣，键盘回焦不挤动操作栏',async({page},info)=>{
  await page.goto('/');
  await activate(page.locator('[data-puzzles]'),false);
  await activate(page.locator('[data-puzzle="p16"]'),false);
  const baseline=await geometry(page),card=createPuzzleBattle('p16').hand[0];
  expect(card.fusedFrom).toBeDefined();
  singleScreen(baseline);
  await page.keyboard.press('1');
  const glossary=page.locator('[data-card-keywords]');
  await expect(glossary.locator('[data-hand-card-details]')).toContainText(cardRulesText(card,'zh'));
  for(const tag of ['range:'+card.range,...card.sigils.map(s=>'sigil:'+s),'resonance:'+card.resonance]){
    await expect(glossary.locator('[data-keyword="'+tag+'"]')).toBeVisible();
  }
  await page.keyboard.press('k');
  await expect(glossary).toBeFocused();
  await unchanged(page,baseline);
  await info.attach('puzzle-card-details',{body:await page.screenshot(),contentType:'image/png'});
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-card="0"]')).toBeFocused();
  await unchanged(page,baseline);
});

test('自定义扩手真实抽到十一张，数字 0 与减号均可从同一行直接选中',async({page},info)=>{
  const journey=createCustomRun({seed:0,hero:'vanguard',mutators:['deep-hand','charged-core','bounty','twin-heirlooms']});
  const run=reach(journey,r=>r.phase==='combat' && r.nodeId==='a3r6l1' &&
    r.combat?.hand.length===8 && r.combat.hand.at(-1)?.id==='waystone');
  await page.goto('/');
  await restore(page,shareRun(run));
  for(const [index,key,expectedCount] of [[3,'4',9],[5,'6',10],[9,'0',11]] as const){
    await page.keyboard.press(key);
    await expect(page.locator('[data-card="'+index+'"]')).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('[data-cell="3"]')).toHaveClass(/\baim\b/);
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-card]')).toHaveCount(expectedCount);
  }
  const baseline=await geometry(page);
  singleScreen(baseline);
  for(const [index,key] of [[9,'0'],[10,'-']] as const){
    await page.keyboard.press(key);
    await expect(page.locator('[data-card="'+index+'"]')).toHaveAttribute('aria-pressed','true');
    await unchanged(page,baseline);
  }
  const hand=await page.locator('.hand-cards').evaluate(el=>({inner:el.clientWidth,scroll:el.scrollWidth,offset:el.scrollLeft}));
  expect(hand.scroll).toBeLessThanOrEqual(hand.inner+1);
  expect(hand.offset).toBe(0);
  await info.attach('eleven-cards',{body:await page.screenshot(),contentType:'image/png'});
});

test('分屏窄窗口（680×900）下战斗首屏完整呈现棋盘、全部手牌与结束回合，零纵向滚动',async({page})=>{
  await page.setViewportSize({width:680,height:900});
  await page.goto('/');
  await page.locator('[data-seed]').fill('6');
  for(const s of ['[data-new]','[data-start]','[data-node]:enabled']) await activate(page.locator(s).first(),false);
  const baseline=await geometry(page);
  singleScreen(baseline);
  await expect(page.locator('[data-end]')).toBeInViewport({ratio:1});
  await expect(page.locator('.hand-cards .card').last()).toBeInViewport({ratio:1});
});
