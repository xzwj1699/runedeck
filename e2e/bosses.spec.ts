import { expect, test, type Page } from './fixtures';
import { restore, savedRun } from './runHelpers';
import { bossExamples, bossScene, type BossExample } from '../test-support/bossScenes';
import { applyBotAction, type BotAction } from '../src/engine/ai/bot';
import { chronoForecast } from '../src/engine/combat/bosses/chrono';
import { bossMessages } from '../src/engine/combat/bosses/messages';
import { sovereignForecast } from '../src/engine/combat/bosses/sovereign';
import { endTurn } from '../src/engine/combat/resolver';
import type { CombatState } from '../src/engine/combat/state';
import { samePos, WIDTH } from '../src/engine/grid';
import { importRun, shareRun } from '../src/engine/run/serialization';
import type { Pos, Unit } from '../src/engine/types';

const cellId=(p:Pos)=>String(p.y*WIDTH+p.x);
const cell=(page:Page,p:Pos)=>page.locator('[data-cell="'+cellId(p)+'"]');
const piece=(page:Page,id:string)=>page.locator('[data-unit="'+id+'"]');
const activeBoss=(state:CombatState)=>state.units.find(u=>u.boss && u.hp>0)!;

async function aim(page:Page,action:BotAction<'play'|'step'>,touch:boolean) {
  const tile=cell(page,action.pos);
  if(touch) {
    if(action.kind==='play') await page.locator('[data-card="'+action.index+'"]').tap();
    await tile.tap();
    await expect(page.locator('.touch-aim-hint')).toContainText('再点');
  } else {
    await page.keyboard.press('Escape');
    if(action.kind==='play') await page.keyboard.press(String(action.index+1));
    for(let i=0;i<15 && !(await tile.evaluate(e=>e.classList.contains('aim')));i++)
      await page.keyboard.press(action.kind==='play'?'ArrowRight':'m');
  }
  await expect(tile).toHaveClass(/\baim\b/);
}

async function confirm(page:Page,pos:Pos,touch:boolean) {
  if(touch) await cell(page,pos).tap();
  else await page.keyboard.press('Enter');
}
async function finishTurn(page:Page,touch:boolean) {
  if(touch) await page.locator('[data-end]').tap();
  else await page.keyboard.press('e');
  await expect(page.locator('[data-enemy-sequence]')).toHaveCount(0);
}

async function inspectLaw(page:Page,example:BossExample,touch:boolean) {
  const law=page.locator('[data-boss-law="'+example.id+'"]');
  const trigger=law.locator('[data-law-trigger]'),explanation=law.locator('[data-law-text]');
  await expect(trigger).toHaveAttribute('aria-expanded','false');
  await expect(explanation).toBeHidden();
  if(touch) await trigger.tap();
  else {
    await trigger.hover();
    await expect(explanation).toBeVisible();
    await trigger.focus();
    await trigger.press('Enter');
  }
  await expect(trigger).toHaveAttribute('aria-expanded','true');
  await expect(explanation).toContainText(example.law);
  if(touch) await trigger.tap();
  else await trigger.press('Escape');
  await expect(explanation).toBeHidden();
}

async function checkBoardBefore(page:Page,example:BossExample,state:CombatState,boss:Unit) {
  if(example.id==='chain-warden') await expect(page.locator('[data-chain-cell]')).toHaveCount(WIDTH);
  if(example.id==='twin-crucible') {
    const core=state.units.find(u=>u.templateId==='element-core' && u.hp>0)!;
    await expect(piece(page,boss.id)).toHaveAttribute('data-polarity',boss.polarity!);
    await expect(piece(page,core.id)).toHaveAttribute('data-polarity',boss.polarity==='FIRE'?'FROST':'FIRE');
    await expect(page.locator('[data-core-charge] [data-filled]')).toHaveCount(3);
    expect(boss.charge).toBeGreaterThan(0);
    await expect(page.locator('[data-core-charge] [data-filled="true"]')).toHaveCount(boss.charge!);
  }
  if(example.id==='voltaic-loom') {
    await expect(cell(page,boss.circuitNode!)).toHaveAccessibleName(/关键节点/);
    expect(await page.locator('[data-mesh-cell]').count()).toBeGreaterThan(1);
  }
  if(example.id==='astral-grandmaster') {
    await expect(page.locator('[data-star-laser]')).toBeVisible();
    await expect(page.locator('[data-laser-cell]').first()).toHaveAccessibleName(/回合末 16 伤害/);
  }
  if(example.id==='chrono-maw') {
    const forecast=page.locator('.boss-forecast');
    for(const next of chronoForecast(state,boss)) {
      await expect(forecast).toContainText('第 '+next.turn+' 回合 · '+next.intent.name.zh);
    }
    await expect(forecast).toContainText('待爆碎片');
    if(boss.timeRift) await expect(cell(page,boss.timeRift)).toHaveAccessibleName(/时砂裂隙/);
  }
  if(example.id==='rift-sovereign') {
    await expect(page.locator('[data-rift-astrolabe]')).toBeVisible();
    const law=sovereignForecast(state,boss);
    await expect(page.locator('.boss-forecast')).toContainText('当前生命下限 '+law.floor);
    await expect(cell(page,law.anchor!)).toHaveAccessibleName(/星盘锚点/);
    await expect(page.locator('[data-rewrite-cell]')).toHaveCount(law.strip.length);
  }
}

async function checkBossAfter(page:Page,id:BossExample['id'],touch:boolean) {
  if(id==='monolith-warden') await expect(page.locator('.law-live')).toContainText('岩壳已破');
  if(id==='chain-warden') {
    await expect(page.locator('[data-chain-cell]')).toHaveCount(0);
    await expect(page.locator('.law-live')).toContainText('无锁行');
  }
  if(id==='twin-crucible') await expect(page.locator('[data-core-charge] [data-filled="true"]')).toHaveCount(0);
  if(id==='voltaic-loom') {
    await expect(page.locator('[data-junction-cell]')).toHaveCount(0);
    await expect(page.locator('.law-live')).toContainText('铜网断路');
  }
  if(id==='astral-grandmaster') {
    await expect(page.locator('[data-star-laser]')).toHaveCount(0);
    await expect(page.locator('[data-laser-cell]')).toHaveCount(0);
  }
  if(id==='rift-sovereign') {
    await expect(page.locator('[data-rewrite-cell]')).toHaveCount(0);
    await expect(page.locator('.boss-forecast')).toContainText('本回合移位与改写取消');
    for(const locked of [true,false]) {
      const predicted=(await savedRun(page)).combat!,start=predicted.log.length;
      const law=sovereignForecast(predicted,activeBoss(predicted));
      endTurn(predicted);
      const shifts=predicted.log.slice(start).filter(e=>e.kind==='move' && e.detail==='rift-shift');
      expect(shifts.length>0).toBe(!locked);
      await finishTurn(page,touch);
      if(!locked) {
        await expect(page.locator('[data-rift-shift]')).toBeVisible();
        for(const e of shifts) {
          const occupant=predicted.units.find(u=>u.id===e.unitId)!;
          if(occupant.hp>0)
            await expect(cell(page,occupant.pos).locator('[data-unit="'+occupant.id+'"]')).toBeVisible();
        }
        for(const p of law.strip) await expect(cell(page,p)).toHaveAttribute('data-terrain',predicted.tiles[Number(cellId(p))]);
      }
      expect((await savedRun(page)).combat).toEqual(predicted);
    }
  }
}

for(const example of bossExamples) {
  test(example.id+' 的登场法则、真实反制预览、破局演出与实际结算',async({page},info)=>{
    const scene=bossScene(example), touch=info.project.use.hasTouch===true;
    // The static banner must remain legible for a genuine reduced-motion preference.
    if(example.id==='chrono-maw') await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/');
    await restore(page,scene.opening.map);
    const door=page.locator('[data-node="'+scene.opening.node+'"]');
    if(touch) await door.tap(); else { await door.focus(); await door.press('Enter'); }
    const opened=await savedRun(page);
    const scenes=['gallery','crucible','sanctum','rift'];
    const backdrop=page.locator(`.arena[data-act="${opened.act}"] [data-act-backdrop="${opened.act}"]`);
    await expect(backdrop).toBeVisible();
    await expect(backdrop).toHaveAttribute('data-scene',scenes[opened.act-1]);
    const motion=backdrop.locator('[data-scene-motion]');
    expect(await motion.count()).toBeGreaterThan(0);
    const animated=await motion.evaluateAll(nodes=>nodes.some(n=>getComputedStyle(n).animationName!=='none'));
    expect(animated).toBe(example.id!=='chrono-maw');
    const intro=page.locator('[data-boss-intro="'+example.id+'"]');
    await expect(intro).toBeVisible();
    await expect(intro).toContainText(activeBoss(opened.combat!).name.zh);
    await expect(intro).toContainText('本回合生命下限');
    await inspectLaw(page,example,touch);

    if(shareRun(opened)!==scene.before) await restore(page,scene.before);
    const expected=importRun(scene.before)!,before=expected.combat!,boss=activeBoss(before);
    await checkBoardBefore(page,example,before,boss);
    await aim(page,scene.action,touch);
    const text=bossMessages[example.event]!.zh;
    await expect(page.locator('.aim-readout')).toContainText(text);
    const hpChange=scene.forecast.units.find(u=>u.id===boss.id && u.hpDelta) ??
      scene.forecast.units.find(u=>u.hpDelta && u.id!=='hero')!;
    const target=before.units.find(u=>u.id===hpChange.id)!;
    const hpAfter=target.hp+hpChange.hpDelta;
    await expect(page.locator('.aim-readout')).toContainText('生命 '+target.hp+'→'+hpAfter);
    await expect(piece(page,target.id)).toHaveAttribute('data-hp',String(target.hp));
    const start=before.log.length;
    expect(applyBotAction(expected,scene.action)).toBe(true);
    await confirm(page,scene.action.pos,touch);
    const banner=page.locator('[data-boss-feedback][role="status"] [data-boss-break="'+example.event+'"]');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(text);
    // The gold typesetting has a warm descending RGB gradient, including when motion is reduced.
    const rgb=await banner.evaluate(e=>getComputedStyle(e).color.match(/\d+/g)!.map(Number));
    expect(rgb[0]).toBeGreaterThan(rgb[1]);expect(rgb[1]).toBeGreaterThan(rgb[2]);
    await expect(intro).toHaveCount(0);
    if(hpAfter===0) await expect(piece(page,target.id)).toHaveCount(0);
    else await expect(cell(page,hpChange.to).locator('[data-unit="'+target.id+'"]')).toHaveAttribute('data-hp',String(hpAfter));
    const saved=(await savedRun(page)).combat!;
    expect(saved.log.slice(start)).toEqual(scene.forecast.events);
    expect(saved).toEqual(expected.combat);
    await checkBossAfter(page,example.id,touch);

    if(example.id==='astral-grandmaster') {
      expect(scene.seals).toBeDefined();
      await restore(page,scene.seals!.before);
      await expect(page.locator('[data-seal-cell]')).toHaveCount(2);
      await expect(page.locator('[data-seal-cell]').first()).toHaveAccessibleName(/天元格/);
      const step=scene.seals!.step;
      if(step) {await aim(page,{kind:'step',pos:step},touch);await confirm(page,step,touch);}
      const projected=(await savedRun(page)).combat!,prior=projected.log.length;
      expect(activeBoss(projected).seals?.some(p=>projected.units.some(u=>
        u.kind!=='enemy' && u.hp>0 && samePos(p,u.pos)))).toBe(true);
      endTurn(projected);
      await finishTurn(page,touch);
      const resolved=(await savedRun(page)).combat!;
      expect(resolved.log.slice(prior).some(e=>e.detail==='claim-seal')).toBe(true);
      expect(resolved.starPowerTurn).toBe(resolved.turn);
      expect(resolved).toEqual(projected);
      await expect(page.locator('.energy b')).toHaveText(resolved.energy+' / '+resolved.maxEnergy);
    }
  });
}
