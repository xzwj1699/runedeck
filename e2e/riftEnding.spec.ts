import { continueBattle } from './combatInput';
import { expect, test, type Locator, type Page } from './fixtures';
import { restore, savedRun } from './runHelpers';
import { walkRift } from '../test-support/riftWalk';
import { chooseCombatAction } from '../src/engine/ai/tactics';
import { validTargets } from '../src/engine/combat/resolver';
import { previewCardPlay } from '../src/engine/combat/preview';
import { getHero } from '../src/engine/combat/state';
import { claimKey, takeReward, type RiftKey } from '../src/engine/run/runState';
import { importRun, shareRun } from '../src/engine/run/serialization';

async function activate(button:Locator,touch:boolean) {
  if (touch) await button.tap();
  else {await button.focus();await button.press('Enter');}
}

function journeyCheckpoints() {
  const keys:{key:RiftKey;code:string}[] = [];
  let gate='', chosen:number|null=null;
  const run=walkRift(2654393344,(state,action)=>{
    if (action.kind==='key') keys.push({key:action.key,code:shareRun(state)});
    if (action.kind==='open-rift') {gate=shareRun(state);chosen=action.index;}
  });
  expect(run.phase).toBe('victory');
  expect(keys).toHaveLength(3);
  expect(gate).toBeTruthy();
  return {keys,gate,chosen};
}

/** Play the whole hidden duel with browser inputs, including the two opening shield rounds. */
async function winDuel(page:Page,touch:boolean) {
  let plays=0, lastTurn=0, finisherPreview=false;
  for (let i=0;i<150;i++) {
    const run = await savedRun(page), c=run.combat;
    if(c && c.outcome!=='active'){expect(c.outcome).toBe('victory');await continueBattle(page,touch);continue;}
    if (!c) {
      expect([run.phase,run.act,run.visited.length]).toEqual(['victory',4,37]);
      expect(lastTurn).toBeGreaterThanOrEqual(3);
      return;
    }
    const boss=c.units.find(u=>u.templateId==='rift-sovereign')!;
    lastTurn=c.turn;
    if (c.turn===1) expect(boss.hp).toBeGreaterThanOrEqual(Math.ceil(boss.maxHp*2/3));
    if (c.turn===2) expect(boss.hp).toBeGreaterThanOrEqual(Math.ceil(boss.maxHp/3));
    const action=chooseCombatAction(c,plays);
    if (action.kind==='end') {
      expect(action.guarded).toBe(false);
      if (touch) await page.locator('[data-end]').tap();
      else await page.keyboard.press('e');
      await expect(page.locator('[data-enemy-sequence]')).toHaveCount(0);
      plays=0;
    } else if (action.kind==='step') {
      const at=getHero(c).pos;
      const dir=action.pos.x>at.x?'right':action.pos.x<at.x?'left':action.pos.y>at.y?'down':'up';
      if (touch) {
        const step=page.locator(`[data-step-direction="${dir}"]`);
        await step.tap();await step.tap();
      } else await page.keyboard.press({right:'d',left:'a',down:'s',up:'w'}[dir]);
    } else {
      const {index,pos}=action;
      const forecast=previewCardPlay(c,index,pos)!;
      const delta=forecast.units.find(u=>u.id===boss.id);
      const cell=page.locator(`[data-cell="${pos.y*5+pos.x}"]`);
      if (touch) {
        await page.locator(`[data-card="${index}"]`).tap();
        await cell.tap();
      } else {
        await page.keyboard.press('Escape');
        await page.keyboard.press(String(index+1));
        const slot=validTargets(c,index).findIndex(p=>p.x===pos.x && p.y===pos.y);
        for (let i=0;i<slot;i++) await page.keyboard.press('ArrowRight');
      }
      if (delta?.hpDelta) {
        await expect(page.locator('.aim-readout')).toContainText(boss.hp+'→'+(boss.hp+delta.hpDelta));
        if (delta.lethal) {
          await expect(page.locator('.aim-readout')).toContainText('斩杀');
          finisherPreview=true;
        }
      }
      if (touch) await cell.tap(); else await page.keyboard.press('Enter');
      const next=await savedRun(page);
      if (next.combat) expect(next.combat.units.find(u=>u.id===boss.id)!.hp).toBe(boss.hp+(delta?.hpDelta??0));
      else expect(finisherPreview).toBe(true);
      plays++;
    }
  }
  throw new Error('Rift duel did not finish through the game controls');
}

test('三钥实际代价、普通与隐藏结局分支、完整主宰战和永久徽章',async({page},info)=>{
  test.setTimeout(90_000);
  const touch=info.project.use.hasTouch===true;
  const {keys,gate,chosen}=journeyCheckpoints();
  await page.goto('/');
  for (const {key,code} of keys) {
    const expected=importRun(code)!;
    expect(claimKey(expected,key)).toBe(true);
    await restore(page,code);
    await activate(page.locator(`[data-key="${key}"]`),touch);
    expect(await savedRun(page)).toEqual(expected);
    if (key==='red') await expect(page.locator('[data-reward="skip"]')).toBeVisible();
  }
  for (const path of ['standard','rift'] as const) {
    await restore(page,gate);
    await page.locator('[data-rift-card]').selectOption(chosen===null?'skip':String(chosen));
    await activate(page.locator(`[data-ending="${path}"]`),touch);
    const expected=importRun(gate)!;
    expect(takeReward(expected,chosen,path==='rift')).toBe(true);
    expect(await savedRun(page)).toEqual(expected);
    if (path==='standard') await expect(page.getByRole('heading',{name:'三幕凯旋'})).toBeVisible();
  }
  const bossNode=page.getByRole('button',{name:'挑战裂隙主宰'});
  await expect(page.locator('.rift-map [data-map-anchor]:enabled')).toHaveCount(1);
  await expect(bossNode).toBeFocused();
  await expect(bossNode).toBeInViewport({ratio:1});
  if(touch) await bossNode.tap();
  else {
    const initial=page.viewportSize()!;
    for(const size of [{width:1280,height:720},{width:1440,height:820},initial]){
      await page.setViewportSize(size);
      const placement=await bossNode.evaluate(el=>{
        const map=el.closest('.rift-map')!.getBoundingClientRect(),b=el.getBoundingClientRect();
        return {x:Math.abs(b.left+b.width/2-map.left-map.width/2),y:Math.abs(b.top+b.height/2-map.top-map.height/2),
          overflow:document.documentElement.scrollHeight-innerHeight,offset:scrollY};
      });
      expect(placement.x).toBeLessThanOrEqual(1);expect(placement.y).toBeLessThanOrEqual(1);
      expect(placement).toMatchObject({overflow:0,offset:0});
    }
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.enemy-row[data-inspect="rift-sovereign"]')).toBeVisible();
  await winDuel(page,touch);
  await expect(page.getByRole('heading',{name:'真结局 · 裂隙归寂'})).toBeVisible();
  await page.reload();
  await activate(page.locator('[data-open-codex]'),touch);
  await expect(page.locator('[data-true-ending-badge]')).toContainText('裂隙归寂');
  await activate(page.locator('[data-codex-tab="achievements"]'),touch);
  await expect(page.locator('[data-achievement="riftfall"]')).toContainText('已解锁');
  await activate(page.locator('[data-codex-tab="history"]'),touch);
  await expect(page.locator('.ledger tbody tr')).toHaveCount(1);
  await expect(page.locator('.ledger tbody tr')).toContainText('第4幕 · 37 房间');
  await expect(page.locator('.ledger tbody tr')).toContainText('真结局');
});
