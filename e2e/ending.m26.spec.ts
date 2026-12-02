import {test,expect,type Page} from './fixtures';
import {activate,continueBattle,submitCombatInput} from './combatInput';
import {restore,savedRun} from './runHelpers';
import {applyBotAction,nextBotAction} from '../src/engine/ai/bot';
import {getHero,cloneCombat} from '../src/engine/combat/state';
import {endTurn} from '../src/engine/combat/resolver';
import {heroCatalog} from '../src/engine/heroes';
import {createProfile,beginAttempt,readProfile} from '../src/engine/meta/profile';
import {createCustomRun} from '../src/engine/run/custom';
import {createRun,enterRoom,takeReward,type RunState} from '../src/engine/run/runState';
import {deserializeRun,shareRun} from '../src/engine/run/serialization';

test.use({reducedMotion:'reduce'});
const standardKey='runedeck.run.v1',customKey='runedeck.custom.v1';
const stored=(page:Page,key:string)=>page.evaluate(k=>localStorage.getItem(k),key);
const profile=async(page:Page)=>readProfile(await stored(page,'runedeck.profile.v1')??'');

/** Use the recorded deaths at each settled encounter as an independent check on the final ledger. */
function finalReward(){
  const run=createRun(2654393344,'elementalist');
  beginAttempt(createProfile(),run);
  let enemies=0,bosses=0,plays=0;
  for(let i=0;i<1600;i++){
    if(run.act===3 && run.phase==='reward' && run.map.find(n=>n.id===run.nodeId)?.type==='boss') return {run,enemies,bosses};
    const action=nextBotAction(run,plays);
    if(action.kind==='finish' && run.combat){
      const battle=run.combat;
      const defeated=new Set(battle.log.filter(e=>e.kind==='death').map(e=>e.unitId));
      for(const member of battle.units) if(defeated.has(member.id) && member.hp===0 && member.kind==='enemy' &&
        !['rock-pillar','sigil-mirror','element-core','star-mirror'].includes(member.templateId)){
        enemies++;if(member.boss) bosses++;
      }
    }
    if(!applyBotAction(run,action)) break;
    if(action.kind==='play') plays++;else if(action.kind==='end' || action.kind==='enter') plays=0;
  }
  throw new Error('No legitimate Act III final reward on the winning route');
}

function lastTurn(run:RunState) {
  if(!enterRoom(run,run.map[0].id) || !run.combat) throw new Error('Expected a first battle');
  while(run.combat.turn<60 && run.combat.outcome==='active'){
    const next=cloneCombat(run.combat);
    endTurn(next);
    if(next.outcome==='defeat') return run;
    endTurn(run.combat);
  }
  throw new Error('No lethal opening encounter');
}
async function lose(page:Page,run:RunState,touch:boolean){
  await restore(page,shareRun(run));
  await submitCombatInput(page,{kind:'end'},touch);
  await continueBattle(page,touch);
  await expect(page.locator('[data-run-ending="defeat"]')).toBeVisible();
}

test('第三幕胜利逐项核对本局战绩，刷新不重复入册，回标题只清理已完结的标准槽',async({page},info)=>{
  const touch=!!info.project.use.hasTouch,{run,enemies,bosses}=finalReward();
  const other=createCustomRun({seed:51,hero:'chronoblade',mutators:['charged-core']});
  await page.goto('/');
  await restore(page,shareRun(other));
  const untouched=await stored(page,customKey);
  await restore(page,shareRun(run));
  await activate(page.locator('[data-reward="skip"]'),touch);
  expect(takeReward(run,null)).toBe(true);
  const ending=page.locator('[data-run-ending="victory"]');
  const check=async()=>{
    const stats={hero:heroCatalog[run.hero].name.zh,seed:run.seed,act:3,enemies,bosses,
      fusions:run.deck.filter(card=>card.rarity==='fused').length,relics:run.relics.length};
    for(const [key,value] of Object.entries(stats)) await expect(ending.locator('[data-ending-stat="'+key+'"]')).toHaveText(String(value));
    await expect(ending.locator('[data-retry-seed]')).toHaveText('同种子重试');
    await expect(ending.locator('[data-retry-hero]')).toHaveText('同职业再来一局');
    await expect(ending.locator('[data-home]')).toHaveText('返回主界面');
  };
  expect(bosses).toBe(3);expect(enemies).toBeGreaterThan(3);
  await check();
  expect(await savedRun(page)).toEqual(run);
  await page.reload();await check();
  const log=await profile(page);
  expect(log.history).toHaveLength(1);expect(log.history[0].outcome).toBe('victory');
  const journalBytes=await stored(page,'runedeck.profile.v1');
  expect(log.ascension.elementalist).toBe(1);expect(log.achievements.length).toBeGreaterThan(0);
  await activate(ending.locator('[data-home]'),touch);
  expect(await stored(page,standardKey)).toBeNull();
  expect(await stored(page,customKey)).toBe(untouched);
  await page.reload();
  await expect(page.locator('[data-continue]')).toHaveCount(0);
  expect(await stored(page,'runedeck.profile.v1')).toBe(journalBytes);
  const resume=page.locator('[data-custom-continue]');
  await expect(resume).toContainText(heroCatalog.chronoblade.name.zh);
  await activate(resume,touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','map');
  expect((await profile(page)).history).toEqual(log.history);
});

test('标准陨落后同种子生成全新尝试，标题摘要显示存档的真实英雄生命并能继续同一战斗',async({page},info)=>{
  const touch=!!info.project.use.hasTouch,run=createRun(1,'vanguard',{ascension:2});
  beginAttempt(createProfile(),run);
  const stand=lastTurn(run);
  await page.goto('/');
  await lose(page,stand,touch);
  await activate(page.locator('[data-retry-seed]'),touch);
  const fresh=await savedRun(page);
  expect(fresh).toEqual({...createRun(run.seed,run.hero,{ascension:2}),journalId:fresh.journalId});
  expect(fresh.journalId).toBeGreaterThan(run.journalId!);
  await activate(page.locator('[data-node]:enabled').first(),touch);
  await submitCombatInput(page,{kind:'end'},touch);
  const mid=await savedRun(page),hero=getHero(mid.combat!);
  await activate(page.locator('header [data-home]'),touch);
  const resume=page.locator('[data-continue]');
  await expect(resume).toContainText(hero.name.zh+' · 第 1 幕 · '+hero.hp+'/'+hero.maxHp+' 生命');
  await page.reload();await activate(resume,touch);
  expect(await savedRun(page)).toEqual(mid);
  await expect(page.locator('[data-cell]')).toHaveCount(15);
});

test('自定义陨落以同职业新种子保留开局变律，退出结算仅清自定义槽且不改普通远征记录',async({page},info)=>{
  const touch=!!info.project.use.hasTouch,standard=createRun(898,'artificer');
  await page.goto('/');await restore(page,shareRun(standard));
  const original=await stored(page,standardKey),journal=await stored(page,'runedeck.profile.v1');
  const run=lastTurn(createCustomRun({seed:1,hero:'chronoblade',mutators:['loaded-purse','field-kit']}));
  await lose(page,run,touch);
  await activate(page.locator('[data-retry-hero]'),touch);
  const next=deserializeRun(await stored(page,customKey)??'')!;
  expect(next.seed).not.toBe(run.seed);
  expect(next).toEqual(createCustomRun({seed:next.seed,hero:run.hero,mutators:run.custom!}));
  await lose(page,run,touch);
  const archive=await stored(page,'runedeck.replays.v1');
  expect(archive).toContain('RR1:');
  await activate(page.locator('[data-run-ending] [data-home]'),touch);
  await page.reload();
  expect(await stored(page,customKey)).toBeNull();
  expect(await stored(page,'runedeck.replays.v1')).toBe(archive);
  expect(await stored(page,standardKey)).toBe(original);
  expect(await stored(page,'runedeck.profile.v1')).toBe(journal);
  await expect(page.locator('[data-custom-continue]')).toHaveCount(0);
  await activate(page.locator('[data-continue]'),touch);
  expect(await savedRun(page)).toEqual(standard);
});

test('每日结算保留同日重试入口，同职业新种子回到普通远征，原每日成绩只有一条',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  const run=createRun(0,'artificer',{daily:'20260227'});beginAttempt(createProfile(),run);
  const stand=lastTurn(run);
  await page.goto('/');await lose(page,stand,touch);
  const first=(await profile(page)).dailyBest;
  expect(first).toHaveLength(1);expect(first[0]).toMatchObject({seed:20260227,dailyDate:'20260227',outcome:'defeat'});
  await activate(page.locator('[data-retry-seed]'),touch);
  expect((await savedRun(page)).daily).toEqual(run.daily);
  await lose(page,stand,touch);
  await activate(page.locator('[data-retry-hero]'),touch);
  const next=await savedRun(page);
  expect(next.seed).not.toBe(run.seed);
  expect(next).toEqual({...createRun(next.seed,run.hero),journalId:next.journalId});
  expect((await profile(page)).dailyBest).toEqual(first);
});

test('返回标题再刷新只清理本标签页已退出的结算，另一槽的待阅结果可刷新',async({page,context},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  await lose(page,lastTurn(createRun(1)),touch);
  const second=await context.newPage();
  await second.goto('/');
  await lose(second,lastTurn(createCustomRun({seed:1,hero:'vanguard',mutators:[]})),touch);
  const pending=await stored(second,customKey);
  expect(deserializeRun(pending!)?.phase).toBe('defeat');
  await activate(page.locator('[data-run-ending] [data-home]'),touch);
  await page.reload();
  await expect(page.locator('[data-continue],[data-custom-continue]')).toHaveCount(0);
  expect(await stored(page,standardKey)).toBeNull();expect(await stored(page,customKey)).toBe(pending);
  await second.reload();
  await expect(second.locator('[data-run-ending="defeat"]')).toBeVisible();
  await activate(second.locator('[data-run-ending] [data-home]'),touch);
  expect(await stored(page,customKey)).toBeNull();
  await second.close();
});

test('临时拒写战史后仍能刷新结算，恢复存储后补录一次再清槽',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');
  const stand=lastTurn(createRun(1));
  await restore(page,shareRun(stand));
  // Only the journal write fails. The expedition and its combat replay must still be saved.
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage && key==='runedeck.profile.v1') throw new DOMException('Full','QuotaExceededError');
      return set.call(this,key,value);
    };
  });
  await submitCombatInput(page,{kind:'end'},touch);await continueBattle(page,touch);
  await expect(page.locator('[data-run-ending="defeat"]')).toBeVisible();
  expect((await profile(page)).history).toHaveLength(0);
  expect((await savedRun(page)).phase).toBe('defeat');
  await page.reload();
  await expect(page.locator('[data-run-ending="defeat"]')).toBeVisible();
  expect((await profile(page)).history).toHaveLength(1);
  await activate(page.locator('[data-run-ending] [data-home]'),touch);await page.reload();
  expect(await stored(page,standardKey)).toBeNull();
  expect((await profile(page)).history).toHaveLength(1);
});
