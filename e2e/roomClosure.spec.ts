import {test,expect,type Page} from './fixtures';
import {activate} from './combatInput';
import {savedRun} from './runHelpers';
import {availableNodes,createRun} from '../src/engine/run/runState';
import {shareRun} from '../src/engine/run/serialization';
import {applyBotAction,nextBotAction} from '../src/engine/ai/bot';

function checkpoint(room:'forge'|'campfire'){
  const run=createRun(14);
  let plays=0;
  for(let n=0;n<1200;n++){
    if(run.phase==='map' && run.act===(room==='forge'?2:1) && (room==='forge' || run.hp<run.maxHp) &&
      availableNodes(run).some(node=>node.type===room)) return run;
    const action=nextBotAction(run,plays);
    if(action.kind==='done' || !applyBotAction(run,action)) break;
    if(action.kind==='play') plays++;else if(action.kind!=='step') plays=0;
  }
  throw Error('No reachable '+room);
}
async function enter(page:Page,code:string,room:string,touch:boolean) {
  await activate(page.locator('[data-share]'),touch);
  await page.locator('[data-code]').fill(code);
  await activate(page.locator('[data-import]'),touch);
  await activate(page.locator('[data-room-type="'+room+'"]:enabled').first(),touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen',room);
}
test('营地休息、升级、领钥及融合都自动回图，结果可打开实装牌组',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  const camp=checkpoint('campfire'),code=shareRun(camp);
  for(const kind of ['rest','upgrade','gold','fuse'] as const){
    await enter(page,code,'campfire',touch);
    const selected=Number(await page.locator('[data-service="upgrade"]').inputValue());
    const product=await page.locator('[data-forge-result]').innerText();
    if(touch && kind==='fuse'){
      const geometry=await page.locator('.forge-workbench').evaluate(work=>{
        const bounds=(s:string)=>work.querySelector(s)!.getBoundingClientRect();
        const controls=bounds('.forge-controls'),orders=bounds('.forge-review'),result=bounds('.forge-result'),confirm=bounds('[data-forge-confirm]');
        return {stacked:controls.bottom<=orders.top && orders.bottom<=result.top,button:confirm.height,
          scrolls:document.documentElement.scrollHeight>innerHeight,width:document.documentElement.scrollWidth,
          readable:work.querySelector('.forge-review')!.clientHeight>=work.querySelector('.forge-review')!.scrollHeight};
      });
      expect(geometry).toMatchObject({stacked:true,scrolls:true,width:390,readable:true});
      expect(geometry.button).toBeGreaterThanOrEqual(44);
    }
    const choice={rest:'[data-rest]',upgrade:'[data-upgrade]',gold:'[data-key="gold"]',fuse:'[data-forge-confirm]'};
    await activate(page.locator(choice[kind]),touch);
    await expect(page.locator('main')).toHaveAttribute('data-screen','map');
    const receipt=page.locator('[data-room-receipt="'+kind+'"]');
    await expect(receipt).toBeVisible();
    await expect(receipt.locator('[data-room-remaining]')).toHaveCount(0);
    const run=await savedRun(page);
    if(kind==='rest') {
      expect(run.hp).toBeGreaterThan(camp.hp);
      await expect(receipt).toContainText(camp.hp+' → '+run.hp);
    }else if(kind==='gold'){
      expect(run.keys).toContain('gold');
      await expect(receipt).toContainText('金钥匙');
    }else await expect(receipt).toContainText(kind==='upgrade'?run.deck[selected].name.zh:product);
    await activate(receipt.locator('[data-pile="deck"]'),touch);
    await expect(page.locator('dialog .pile-list>div')).toHaveCount(run.deck.length);
    if(kind==='upgrade'||kind==='fuse') await expect(page.locator('.pile-list')).toContainText(kind==='upgrade'?run.deck[selected].name.zh:product);
    await activate(page.locator('dialog [data-close]'),touch);
    await expect(receipt.locator('[data-pile]')).toBeFocused();
    await page.reload();
    expect((await savedRun(page)).phase).toBe('map');
    expect((await savedRun(page)).deck).toEqual(run.deck);
  }
});

test('远古熔炉依照实际可选动作留驻，最后一次升华返回星图',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  await enter(page,shareRun(checkpoint('forge')),'forge',touch);
  const product=await page.locator('[data-forge-result]').innerText();
  await activate(page.locator('[data-forge-confirm]'),touch);
  const fused=page.locator('[data-room-receipt="fuse"]');
  await expect(fused).toContainText(product);await expect(fused.locator('[data-room-remaining]')).toContainText('铭刻 / 升华');
  await expect(page.locator('main')).toHaveAttribute('data-screen','forge');
  await activate(page.locator('[data-forge-mode="imprint"]'),touch);
  const i=(await savedRun(page)).deck.findIndex(c=>c.name.zh===product);
  await page.locator('[data-forge-input="base"]').selectOption(String(i));
  const sigil=await page.locator('[data-forge-input="sigil"] option:checked').innerText();
  await activate(page.locator('[data-forge-confirm]'),touch);
  const imprinted=page.locator('[data-room-receipt="imprint"]');
  await expect(imprinted).toContainText(product);await expect(imprinted).toContainText(sigil);
  await expect(imprinted.locator('[data-room-remaining]')).toHaveText('仍可 · 升华');
  await page.reload();
  await expect(page.locator('main')).toHaveAttribute('data-screen','forge');
  await activate(page.locator('[data-forge-mode="mythic"]'),touch);
  await page.locator('[data-forge-input="base"]').selectOption(String(i));
  const elevated=await page.locator('[data-forge-result]').innerText();
  await activate(page.locator('[data-forge-confirm]'),touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','map');
  const final=page.locator('[data-room-receipt="mythic"]');
  await expect(final).toContainText(elevated);await expect(final).toContainText('2/3');
  await activate(final.locator('[data-pile="deck"]'),touch);
  await expect(page.locator('.pile-list')).toContainText(elevated);
  expect((await savedRun(page)).mythicUsed).toBe(true);
});
