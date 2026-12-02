import {expect,test,type Page} from './fixtures';
import {activate} from './combatInput';
import {onScreen} from './roomGeometry';
import {restore,savedRun} from './runHelpers';
import {applyBotAction,nextBotAction} from '../src/engine/ai/bot';
import {canImprint,imprintCard} from '../src/engine/cards/fusion';
import {canUpgrade,upgradeCard} from '../src/engine/cards/upgrade';
import {sigils} from '../src/engine/cards/sigils';
import type {Card} from '../src/engine/cards/types';
import {availableNodes,createRun,enterRoom} from '../src/engine/run/runState';
import {importRun,shareRun} from '../src/engine/run/serialization';
import {cardRulesText} from '../src/ui/cardRules';

function checkpoint(room:'shop'|'campfire'){
  for(const seed of [62,14,42]){
    const run=createRun(seed);
    let plays=0;
    for(let n=0;n<650;n++){
      const node=availableNodes(run).find(x=>x.type===room);
      if(node){
        const code=shareRun(run),copy=importRun(code)!;
        enterRoom(copy,node.id);
        const workable=room==='campfire'?copy.deck.some(c=>!c.cost && canUpgrade(c)):
          copy.gold>=60 && copy.deck.some((c,i)=>i>1 && c.fusedFrom && canImprint(c,copy.shop!.offers.find(o=>o.kind==='imprint')!.sigil!));
        if(workable) return {code,node:node.id};
      }
      const action=nextBotAction(run,plays);
      if(action.kind==='done'||!applyBotAction(run,action)) break;
      if(action.kind==='play') plays++;else if(action.kind!=='step') plays=0;
    }
  }
  throw Error('No reachable service with eligible materials');
}

async function visit(page:Page,room:'shop'|'campfire',touch:boolean){
  const {code,node}=checkpoint(room);
  await page.goto('/');await restore(page,code);await activate(page.locator('[data-node="'+node+'"]'),touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen',room);
  return savedRun(page);
}
function panel(page:Page,kind:string){return page.locator('[data-service-preview="'+kind+'"]');}
function field(page:Page,kind:string){return page.locator('[data-service="'+kind+'"]');}

async function previewCard(page:Page,kind:string,card:Card,lang:'zh'|'en'){
  const preview=panel(page,kind);
  await expect(preview.locator('[data-service-name]')).toContainText(card.name[lang]);
  await expect(preview.locator('[data-service-cost]')).toContainText(card.xCost?'X':String(card.cost));
  await expect(preview.locator('[data-range]')).toHaveAttribute('data-range',card.range);
  await expect(preview.locator('[data-service-rules]')).toHaveText(cardRulesText(card,lang));
  await expect(preview.locator('[data-service-sigils]')).toContainText(card.sigils.length+'/'+(card.mythic?3:2));
  for(const sigil of card.sigils) await expect(preview.locator('[data-service-sigils]')).toContainText(sigils[sigil].description[lang]);
}

async function panelGeometry(page:Page,kind:string,touch:boolean){
  if(!touch){
    const selector=kind==='upgrade'?'[data-rest],[data-upgrade],[data-key],[data-service],[data-service-preview],.forge-preview,[data-forge-confirm],[data-leave]':
      '.wares article,.wares article>h3,.wares article>p,.wares article>.range-badge,[data-service],[data-service-preview],[data-buy],[data-leave]';
    await onScreen(page,selector);
  }
  const details=await panel(page,kind).evaluate(el=>{
    const select=el.previousElementSibling!,region=el.getBoundingClientRect(),input=select.getBoundingClientRect();
    const hit=document.elementFromPoint(region.left+region.width/2,region.top+region.height/2);
    return {below:region.top>=input.bottom-1,painted:!!hit && el.contains(hit) && region.top>=0 && region.bottom<=innerHeight,
      height:el.clientHeight,scroll:el.scrollHeight,screenOverflow:document.documentElement.scrollHeight-innerHeight,
      widthOverflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};
  });
  expect(details.below).toBe(true);expect(details.widthOverflow).toBe(0);
  if(touch) expect(details.scroll).toBeLessThanOrEqual(details.height+1);
  else {
    expect(details.painted).toBe(true);expect(details.screenOverflow).toBe(0);
    const button=page.locator(kind==='upgrade'?'[data-upgrade]':'[data-buy="'+kind+'"]');
    await expect(button).toBeInViewport({ratio:1});
  }
}

test('营地换牌即见实际费用或零费额外格挡，切换语言后升级同一张牌',async({page},info)=>{
  const touch=!!info.project.use.hasTouch,run=await visit(page,'campfire',touch);
  const upgraded=run.deck.findIndex(c=>c.cost>0 && canUpgrade(c)),zero=run.deck.findIndex(c=>c.cost===0 && canUpgrade(c));
  const selector=field(page,'upgrade'),change=panel(page,'upgrade').locator('[data-service-change]');
  await selector.selectOption(String(upgraded));await previewCard(page,'upgrade',run.deck[upgraded],'zh');
  await expect(change).toContainText(run.deck[upgraded].cost+' → '+upgradeCard(run.deck[upgraded]).cost);
  await selector.selectOption(String(zero));await previewCard(page,'upgrade',run.deck[zero],'zh');
  await expect(change).toContainText('获得 3 格挡');await panelGeometry(page,'upgrade',touch);
  await activate(page.locator('[data-lang]'),touch);
  await expect(selector).toHaveValue(String(zero));await previewCard(page,'upgrade',run.deck[zero],'en');
  await expect(change).toContainText('gain 3 Block');await panelGeometry(page,'upgrade',touch);
  await activate(page.locator('[data-upgrade]'),touch);await expect(page.locator('main')).toHaveAttribute('data-screen','map');
  const next=await savedRun(page);
  expect(next.deck[zero]).toEqual(upgradeCard(run.deck[zero]));expect(next.deck[upgraded]).toEqual(run.deck[upgraded]);
});

test('商店预览保留同一张融合牌，删除前排后铭刻到顺移的实际槽位',async({page},info)=>{
  const touch=!!info.project.use.hasTouch,shop=await visit(page,'shop',touch);
  const offer=shop.shop!.offers.find(o=>o.kind==='imprint')!,sigil=offer.sigil!;
  const removal=shop.shop!.offers.find(o=>o.kind==='remove')!;
  const index=shop.deck.findIndex((c,i)=>i>1 && c.fusedFrom && canImprint(c,sigil)),card=shop.deck[index],cut=1;
  const ink=field(page,'imprint'),inkPreview=panel(page,'imprint'),removed=shop.deck[cut],after=imprintCard(card,sigil);
  await expect(page.locator('.wares article')).toHaveCount(shop.shop!.offers.length);
  await ink.selectOption(String(index));await previewCard(page,'imprint',card,'zh');
  const slots=(card.mythic?3:2),change=inkPreview.locator('[data-service-change]');
  await expect(change).toContainText(card.sigils.length+'/'+slots+' → '+after.sigils.length+'/'+slots);
  await expect(change).toContainText(sigils[sigil].description.zh);
  await field(page,'remove').selectOption(String(cut));await previewCard(page,'remove',removed,'zh');
  await expect(panel(page,'remove').locator('[data-service-change]')).toContainText(shop.deck.length+' → '+(shop.deck.length-1));
  await panelGeometry(page,'imprint',touch);
  await activate(page.locator('[data-lang]'),touch);await previewCard(page,'imprint',card,'en');
  await expect(change).toContainText(sigils[sigil].description.en);await previewCard(page,'remove',removed,'en');
  if(cardRulesText(after,'en')!==cardRulesText(card,'en')) await expect(inkPreview.locator('[data-service-after-rules]')).toHaveText(cardRulesText(after,'en'));
  await panelGeometry(page,'imprint',touch);await panelGeometry(page,'remove',touch);
  await activate(page.locator('[data-buy="remove"]'),touch);
  const trimmed=await savedRun(page);
  expect(trimmed.deck).toEqual(shop.deck.filter((_,i)=>i!==cut));
  await expect(ink).toHaveValue(String(index-1));await previewCard(page,'imprint',card,'en');
  if(!touch){
    expect(await inkPreview.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeGreaterThan(0);
    await inkPreview.focus();await page.keyboard.press('End');await expect(inkPreview).toBeFocused();
    await expect.poll(()=>inkPreview.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(()=>scrollY)).toBe(0);
  }
  await activate(page.locator('[data-buy="imprint"]'),touch);
  const bought=await savedRun(page);
  expect(bought.deck[index-1]).toEqual(after);
  expect(bought.gold).toBe(shop.gold-removal.price-offer.price);
  await expect(change).toHaveText('Service purchased.');
  await expect(page.locator('[data-buy="imprint"]')).toBeDisabled();
  await panelGeometry(page,'imprint',touch);
  await activate(page.locator('[data-leave]'),touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','map');
});
