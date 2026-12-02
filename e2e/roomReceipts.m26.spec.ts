import { test,expect,type Page } from './fixtures';
import { activate } from './combatInput';
import { restore,savedRun } from './runHelpers';
import { applyBotAction,nextBotAction } from '../src/engine/ai/bot';
import { canEnterRift,createRun,type RunState } from '../src/engine/run/runState';
import { shareRun } from '../src/engine/run/serialization';
import { hasBeltSpace } from '../src/engine/run/charmLoot';
import { charmCatalog } from '../src/engine/charms/catalog';
import { relicCatalog } from '../src/engine/relics/catalog';

function reach(seed:number,ready:(run:RunState)=>boolean){
  const run=createRun(seed,'elementalist');
  let plays=0;
  for(let n=0;n<500;n++){
    if(ready(run)) return run;
    const action=nextBotAction(run,plays,'plan','rift');
    if(action.kind==='done' || !applyBotAction(run,action))break;
    if(action.kind==='play')plays++;
    else if(action.kind!=='step')plays=0;
  }
  throw Error('No reachable room on seed '+seed);
}

const receipt=(page:Page,kind:string)=>page.locator('[data-room-receipt="'+kind+'"]');

async function checkSave(page:Page,before:RunState){
  const saved=await savedRun(page);
  await page.reload();
  expect(await savedRun(page)).toEqual(saved);
  expect(saved.phase).not.toBe(before.phase);
  return saved;
}

test('实际掉落随选牌或跳过入带，手动先领取再续档也只入一次',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  const r=reach(0,run=>run.phase==='reward' && !!run.reward?.charm && hasBeltSpace(run));
  const stone=charmCatalog.get(r.reward!.charm!)!,wallet=r.gold+r.reward!.gold;
  await page.goto('/');
  for(const mode of ['with-card','skip','manual'] as const){
    await restore(page,shareRun(r));
    await expect(page.locator('[data-reward-charm]')).toContainText('自动收入腰带');
    if(mode==='manual'){
      await activate(page.locator('[data-claim-charm]'),touch);
      await page.reload();
      await expect(page.locator('[data-reward-charm]')).toHaveCount(0);
      expect((await savedRun(page)).belt).toEqual([...r.belt!,stone.id]);
    }
    await activate(page.locator(mode==='with-card'?'[data-reward="0"]':'[data-reward="skip"]'),touch);
    const banner=receipt(page,'reward');
    await expect(banner).toContainText('金币 +'+r.reward!.gold);
    if(mode!=='manual') await expect(banner).toContainText('符石入带 '+stone.name.zh);
    if(mode==='with-card') await expect(banner).toContainText(r.reward!.cards[0].name.zh);
    const saved=await checkSave(page,r);
    expect(saved.belt).toEqual([...r.belt!,stone.id]);expect(saved.gold).toBe(wallet);
    expect(saved.deck.length).toBe(r.deck.length+Number(mode==='with-card'));
  }
});

test('满带可保留旧石或弃置后自动收下，三钥奖励带石进入第四幕',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  const full=reach(0,r=>r.phase==='reward' && !!r.reward?.charm && !hasBeltSpace(r));
  await page.goto('/');
  for(const discard of [false,true]){
    await restore(page,shareRun(full));
    await expect(page.locator('[data-reward-charm]')).toContainText('可先弃置一枚腾格');
    await expect(page.locator('[data-claim-charm]')).toBeDisabled();
    if(discard) await activate(page.locator('[data-charm-discard="0"]'),touch);
    await activate(page.locator('[data-reward="skip"]'),touch);
    const stone=charmCatalog.get(full.reward!.charm!)!;
    await expect(receipt(page,'reward')).toContainText((discard?'符石入带 ':'腰带已满，留下 ')+stone.name.zh);
    expect((await checkSave(page,full)).belt).toEqual(discard?[...full.belt!.slice(1),stone.id]:full.belt);
  }
  const third=reach(0,r=>canEnterRift(r) && !!r.reward?.charm && hasBeltSpace(r));
  await restore(page,shareRun(third));
  await page.locator('[data-rift-card]').selectOption('1');
  await activate(page.locator('[data-ending="rift"]'),touch);
  await expect(page.locator('[data-room-type="boss"]')).toBeEnabled();
  const banner=receipt(page,'reward'),stone=charmCatalog.get(third.reward!.charm!)!;
  await expect(banner).toContainText('符石入带 '+stone.name.zh);
  await activate(page.locator('[data-lang]'),touch);
  await expect(banner).toContainText(stone.name.en);
  await expect(banner).toContainText(third.reward!.cards[1].name.en);
  const final=await checkSave(page,third);
  expect(final.act).toBe(4);expect(final.belt).toEqual([...third.belt!,stone.id]);
});

test('营地满血时拒绝休息，宝箱领遗物或换钥分别报告实际所得',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  const camp=reach(0,r=>r.phase==='campfire' && r.hp===r.maxHp);
  await page.goto('/');await restore(page,shareRun(camp));
  const rest=page.locator('[data-rest]');
  await expect(rest).toHaveText('休息（生命已满）');await expect(rest).toBeDisabled();
  await activate(page.locator('[data-lang]'),touch);
  await expect(rest).toHaveText('Rest (HP full)');
  const old=await savedRun(page);
  await page.reload();
  expect(await savedRun(page)).toEqual(old);
  await activate(page.locator('[data-key="gold"]'),touch);
  await expect(receipt(page,'gold')).toContainText('Gold Key acquired');
  const box=reach(0,r=>r.phase==='treasure' && !!r.reward?.relic && !r.keys?.includes('blue'));
  const relic=relicCatalog.get(box.reward!.relic!)!;
  for(const trade of [true,false]){
    await restore(page,shareRun(box));
    await activate(page.locator(trade?'[data-key="blue"]':'[data-leave]'),touch);
    const banner=receipt(page,'treasure');
    await expect(banner).toContainText('Gold +'+box.reward!.gold);
    await expect(banner).toContainText(trade?'Blue Key':relic.name.en);
    const saved=await checkSave(page,box);
    expect(saved.relics.includes(relic.id)).toBe(!trade);
    expect(saved.keys?.includes('blue')??false).toBe(trade);
  }
});

test('奇遇回执点名新诅咒、随机遗物、实扣生命与领取的符石，换语言能打开实装牌组',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  const crypt=reach(15,r=>r.phase==='event' && r.eventId==='crypt');
  await restore(page,shareRun(crypt));
  await activate(page.locator('[data-event="0"]'),touch);
  const banner=receipt(page,'event'),saved=await savedRun(page);
  const curse=saved.deck.at(-1)!,relic=relicCatalog.get(saved.relics.at(-1)!)!;
  await expect(banner).toContainText('获得诅咒 '+curse.name.zh);
  await expect(banner).toContainText(relic.name.zh);
  await activate(page.locator('[data-lang]'),touch);
  await expect(banner).toContainText('Curse gained · '+curse.name.en);
  await expect(banner).toContainText(relic.name.en);
  await activate(banner.locator('[data-pile="deck"]'),touch);
  await expect(page.locator('dialog')).toContainText(curse.name.en);
  await activate(page.locator('dialog [data-close]'),touch);
  await expect(banner.locator('button')).toBeFocused();
  expect(await checkSave(page,crypt)).toEqual(saved);
  const bell=reach(9,r=>r.phase==='event' && r.eventId==='bell' && r.hp>6);
  await restore(page,shareRun(bell));
  await activate(page.locator('[data-event="0"]'),touch);
  await expect(banner).toContainText('HP '+bell.hp+' → '+(bell.hp-6)+' (-6)');
  const garden=reach(7,r=>r.phase==='event' && r.eventId==='garden' && hasBeltSpace(r));
  await restore(page,shareRun(garden));
  await activate(page.locator('[data-event="2"]'),touch);
  await expect(banner).toContainText('Charm stowed · '+charmCatalog.get('healing-dew')!.name.en);
  expect((await checkSave(page,garden)).belt).toEqual([...garden.belt!,'healing-dew']);
});
