import { test,expect,type Page } from './fixtures';
import { activate } from './combatInput';
import { savedRun,restore } from './runHelpers';
import { applyBotAction,nextBotAction } from '../src/engine/ai/bot';
import { approachAims,stepsToReach } from '../src/engine/combat/freeStep';
import { applyCombatInput } from '../src/engine/combat/input';
import { samePos,unitAt } from '../src/engine/grid';
import { validTargets } from '../src/engine/combat/resolver';
import { previewCardPlay } from '../src/engine/combat/preview';
import { cloneCombat,type CombatState } from '../src/engine/combat/state';
import { availableNodes,createRun,enterRoom } from '../src/engine/run/runState';
import { shareRun } from '../src/engine/run/serialization';
import type { Pos } from '../src/engine/types';
import { previewView } from '../src/ui/previewView';

test.use({reducedMotion:'reduce'});
const cell=(p:Pos)=>'[data-cell="'+(p.x+p.y*5)+'"]';
const selected=(i:number)=>'[data-card="'+i+'"]';

async function layout(page:Page) {
  await expect(page.locator('[data-battle-table] .grid')).toBeVisible();
  return page.evaluate(()=>['.grid','.step-strip','.battle-readouts','.hand-cards','[data-end]'].map(selector=>{
    const box=document.querySelector(selector)!.getBoundingClientRect();
    return [box.left+scrollX,box.top+scrollY,box.width,box.height];
  }));
}

function multiTargetBattle() {
  const run=createRun(1);
  enterRoom(run,availableNodes(run)[0].id);
  for(let i=0;i<220;i++){
    const state=run.combat;
    if(state?.outcome==='active') for(const [index,card] of state.hand.entries()){
      if(card.targeting!=='ANY_ENEMY' || !card.effects.some(e=>e.kind==='DAMAGE')) continue;
      for(const {step,targets} of stepsToReach(state,index)){
        if(targets.length<2) continue;
        const after=cloneCombat(state);
        if(!applyCombatInput(after,{kind:'approach',index,cardId:card.id,pos:step})) continue;
        const aims=approachAims(after,index);
        if(aims.length>1) return {code:shareRun(run),index,step,aims};
      }
    }
    if(!applyBotAction(run,nextBotAction(run))) break;
  }
  throw Error('No two-target approach on the legal seed 1 expedition');
}

async function checkAttack(page:Page,before:CombatState,index:number,aim:Pos) {
  const exact=previewCardPlay(before,index,aim)!;
  await expect(page.locator('.aim-readout')).toContainText(previewView(before,exact,'zh').summary);
  expect((await savedRun(page)).combat).toEqual(before);
  const after=cloneCombat(before);
  expect(applyCombatInput(after,{kind:'play',index,cardId:before.hand[index].id,pos:aim})).toBe(true);
  return after;
}

test('青格一次步移、刷新保留预瞄、撤步原样返还、一次确认打出实测伤害',async({page,isMobile})=>{
  await page.goto('/');
  await page.locator('[data-seed]').fill('9');
  for(const s of ['[data-new]','[data-start]','[data-node]:enabled']) await activate(page.locator(s),isMobile);
  const card=page.locator(selected(1)),landing=page.locator('[data-cell="7"]'),enemy=page.locator('[data-cell="8"]');
  const undo=page.locator('[data-undo-approach]');
  const before=(await savedRun(page)).combat!;
  if(isMobile) await card.tap();else await page.keyboard.press('2');
  const bounds=await layout(page);
  await expect(landing).toHaveClass(/step-enable/);
  await activate(landing,isMobile);
  await expect(page.locator('[data-step-budget]')).toHaveText('0/1');
  await expect(card).toHaveAttribute('aria-pressed','true');
  await expect(enemy).toHaveClass(/\baim\b/);
  await expect(enemy).toHaveAttribute('data-approach-target','');
  await expect(undo).toBeEnabled();
  expect(await layout(page)).toEqual(bounds);
  const stepped=(await savedRun(page)).combat!;
  await page.reload();
  await expect(enemy).toHaveClass(/\baim\b/);
  await expect(card).toHaveAttribute('aria-pressed','true');
  expect((await savedRun(page)).combat).toEqual(stepped);
  if(isMobile) await undo.tap();else await page.keyboard.press('z');
  await expect(landing).toHaveClass(/step-enable/);
  await expect(undo).toBeDisabled();
  await expect(card).toHaveAttribute('aria-pressed','true');
  expect((await savedRun(page)).combat).toEqual(before);
  expect(await layout(page)).toEqual(bounds);
  if(isMobile){
    await page.locator('[data-step-direction="right"]').tap();
    await expect(page.locator('.aim-readout')).toContainText('步移 B2→C2');
    expect((await savedRun(page)).combat).toEqual(before);
    await landing.tap();
  }else await page.keyboard.press('d');
  await expect(enemy).toHaveClass(/\baim\b/);
  const expected=await checkAttack(page,(await savedRun(page)).combat!,1,{x:3,y:1});
  if(isMobile) await enemy.tap();else await page.keyboard.press('Enter');
  expect((await savedRun(page)).combat).toEqual(expected);
  await expect(undo).toBeDisabled();
  const brute=expected.units.find(u=>u.templateId==='brute')!;
  await expect(page.locator(cell(brute.pos)+' [data-unit="brute"]')).toHaveAttribute('data-hp',String(brute.hp));
});

test('多敌融合牌保持待选、方向键或点目标确认，伤害与撞击都等于预览',async({page,isMobile})=>{
  const setup=multiTargetBattle();
  await page.goto('/');await restore(page,setup.code);
  const card=page.locator(selected(setup.index)),landing=page.locator(cell(setup.step));
  if(isMobile) await card.tap();else await page.keyboard.press(String(setup.index+1));
  const bounds=await layout(page);
  await activate(landing,isMobile);
  await expect(page.locator('[data-approach-target]')).toHaveCount(setup.aims.length);
  await expect(page.locator('.grid .aim')).toHaveCount(0);
  await expect(page.locator('.aim-readout')).toContainText('请选择高亮目标');
  const before=(await savedRun(page)).combat!;
  await page.keyboard.press('Enter');
  expect((await savedRun(page)).combat).toEqual(before);
  await page.reload();
  await expect(card).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.grid .aim')).toHaveCount(0);
  const aim=setup.aims.at(-1)!,target=page.locator(cell(aim));
  if(isMobile) await target.tap();else await page.keyboard.press('ArrowLeft');
  await expect(target).toHaveClass(/\baim\b/);
  expect(await layout(page)).toEqual(bounds);
  const expected=await checkAttack(page,before,setup.index,aim);
  if(isMobile) await target.tap();else await page.keyboard.press('Space');
  expect((await savedRun(page)).combat).toEqual(expected);
  await expect(page.locator('[data-undo-approach]')).toBeDisabled();
});

function tileSpellBattle(target:(state:CombatState,index:number,step:Pos)=>Pos|undefined) {
  const run=createRun(19,'elementalist');
  enterRoom(run,availableNodes(run)[0].id);
  for(let n=0;n<160;n++){
    const state=run.combat;
    if(state?.outcome==='active') for(const [index,card] of state.hand.entries()){
      if(card.targeting!=='ANY_TILE') continue;
      for(const {step} of stepsToReach(state,index)){
        const pos=target(state,index,step);
        if(pos) return {code:shareRun(run),index,step,pos};
      }
    }
    if(!applyBotAction(run,nextBotAction(run))) break;
  }
  throw Error('Missing tile spell on the seed 19 expedition');
}

test('法术和步移共用落点时可直接施法，保留本回合的免费步数',async({page,isMobile})=>{
  const {code,index,pos}=tileSpellBattle((state,i,step)=>previewCardPlay(state,i,step)?step:undefined);
  await page.goto('/');await restore(page,code);
  const card=page.locator(selected(index)),square=page.locator(cell(pos)),mode=page.locator('[data-direct-aim]');
  if(isMobile) await card.tap();else await page.keyboard.press(String(index+1));
  await expect(square).toHaveClass(/step-enable/);
  await expect(mode).toBeEnabled();
  await activate(mode,isMobile);
  await expect(mode).toHaveAttribute('aria-pressed','true');
  await expect(square).not.toHaveClass(/step-enable/);
  if(isMobile) await square.tap();else await square.hover();
  const before=(await savedRun(page)).combat!;
  const after=await checkAttack(page,before,index,pos);
  if(isMobile) await square.tap();else await square.click();
  expect((await savedRun(page)).combat).toEqual(after);
  expect(after.freeSteps).toBe(before.freeSteps);
});


test('地形牌步移后仍可改瞄空格，一次触摸只预览，键盘可循环完整射程',async({page,isMobile})=>{
  const {code,index,step,pos}=tileSpellBattle((state,i,destination)=>{
    const moved=cloneCombat(state);
    if(!applyCombatInput(moved,{kind:'approach',index:i,cardId:state.hand[i].id,pos:destination})) return;
    const hits=approachAims(moved,i);
    if(hits.length===1) return validTargets(moved,i).find(p=>!unitAt(moved,p) && !samePos(p,hits[0]));
  });
  await page.goto('/');await restore(page,code);
  const card=page.locator(selected(index)),square=page.locator(cell(pos));
  if(isMobile) await card.tap();else await page.keyboard.press(String(index+1));
  const bounds=await layout(page);
  await activate(page.locator(cell(step)),isMobile);
  const before=(await savedRun(page)).combat!,legal=validTargets(before,index);
  await expect(page.locator('[data-approach-target].aim')).toHaveCount(1);
  await expect(page.locator('.tile.legal')).toHaveCount(legal.length);
  await expect(square).not.toHaveAttribute('data-approach-target','');
  const other=(index+1)%before.hand.length;
  expect(other).not.toBe(index);
  if(isMobile){await page.locator(selected(other)).tap();await card.tap();await square.tap();}
  else {
    await page.keyboard.press(String(other+1));
    await page.keyboard.press(String(index+1));
    for(let n=0;n<legal.length && !(await square.getAttribute('class'))?.split(' ').includes('aim');n++) await page.keyboard.press('ArrowRight');
  }
  await expect(square).toHaveClass(/\baim\b/);
  expect(await layout(page)).toEqual(bounds);
  const expected=await checkAttack(page,before,index,pos);
  if(isMobile){
    await expect(page.locator('.touch-aim-hint')).toContainText('再点');
    await square.tap();
  }else await page.keyboard.press('Enter');
  expect((await savedRun(page)).combat).toEqual(expected);
});
