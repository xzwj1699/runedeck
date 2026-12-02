import { activeResonance,cardRulesText } from '../src/ui/cardRules';
import { expect, test, type Locator, type Page } from './fixtures';
import { firstBranch, restore, savedRun } from './runHelpers';
import { nextBotAction, applyBotAction } from '../src/engine/ai/bot';
import { canElevate, canImprint, elevateCard, fuseCards } from '../src/engine/cards/fusion';
import { resonanceCatalog } from '../src/engine/cards/resonances';
import { sigils } from '../src/engine/cards/sigils';
import { availableNodes, type RunState } from '../src/engine/run/runState';
import { shareRun } from '../src/engine/run/serialization';

/** Continue the player's saved run until an Ancient Forge is genuinely reachable in the requested act. */
function nextAncientForge(run:RunState,act:2|3):RunState {
  let plays=0;
  for(let i=0;i<3000;i++){
    if(run.phase==='map' && run.act===act && availableNodes(run).some(n=>n.type==='forge')) return run;
    const action=nextBotAction(run,plays);
    if(action.kind==='done' || !applyBotAction(run,action)) break;
    if(action.kind==='play') plays++; else if(action.kind!=='step') plays=0;
  }
  throw new Error(`Seed ${run.seed} ended at Act ${run.act}, ${run.phase}, before reaching the Act ${act} forge`);
}

async function activate(control:Locator,touch:boolean):Promise<void> {
  if(touch) await control.tap();
  else {await control.focus();await control.press('Enter');}
}

async function fitsViewport(control:Locator,page:Page):Promise<void>{
  const bounds=await control.boundingBox();
  expect(bounds).toBeTruthy();
  expect(bounds!.x).toBeGreaterThanOrEqual(-1);
  expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width+1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
}

async function enterForge(page:Page,run:RunState,ancient:boolean,touch:boolean):Promise<void>{
  await restore(page,shareRun(run));
  const node=page.locator('[data-room-type="forge"]:enabled').first();
  if(ancient) await expect(node).toHaveAccessibleName(/远古熔炉/);
  await activate(node,touch);
  await expect(page.getByRole('heading',{name:ancient?'远古熔炉':'熔炉',exact:true})).toBeVisible();
}

test('互换主副改变金色共鸣，成品可跨幕升华、刻入第三印记并收入本地名人堂',async({page},info)=>{
  const touch=info.project.use.hasTouch===true;
  await page.goto('/');
  const root=firstBranch(14);
  expect(root.visited).toHaveLength(1);
  await enterForge(page,root,false,touch);
  const base=page.locator('[data-forge-input="base"]'),catalyst=page.locator('[data-forge-input="catalyst"]');
  const work=page.locator('.forge-preview'),term=work.locator('.resonance-term');
  const pull=root.deck.findIndex(c=>c.id==='pull'),shove=root.deck.findIndex(c=>c.id==='shove');
  await base.selectOption(String(pull));
  await catalyst.selectOption(String(shove));
  await expect(term).toHaveText('✦ 共鸣 · 锁喉处决');
  const foil=work.locator('[data-card-frame="fused"]');
  await expect(foil.locator('[data-tactic="PULL"][data-tactic-role="primary"]')).toBeVisible();
  await expect(foil.locator('[data-tactic="PUSH"][data-tactic-role="secondary"]')).toBeVisible();
  await expect(work.locator('[data-range]')).toHaveText('同行首敌');
  const current=page.locator('[data-forge-order="current"]'),reverse=page.locator('[data-forge-order="reverse"]');
  await expect(current).toContainText('回钩索 → 裂地猛推');
  await expect(reverse).toContainText('裂地猛推 → 回钩索');
  await expect(reverse).toContainText('幻影折跃');

  const swap=page.locator('[data-forge-swap]');
  await fitsViewport(swap,page);
  if(touch) await swap.tap();
  else {
    await catalyst.focus();
    await catalyst.press('Tab');
    await expect(swap).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(swap).toBeFocused();
  }
  await expect(base).toHaveValue(String(shove));
  await expect(foil.locator('[data-tactic="PUSH"][data-tactic-role="primary"]')).toBeVisible();
  await expect(foil.locator('[data-tactic="PULL"][data-tactic-role="secondary"]')).toBeVisible();
  await expect(catalyst).toHaveValue(String(pull));
  await expect(term).toHaveText('✦ 共鸣 · 幻影折跃');
  await expect(term).toHaveCSS('color','rgb(242, 211, 139)');
  await expect(work.locator('[data-range]')).toHaveText('贴身1');
  const power=fuseCards(root.deck[shove],root.deck[pull],'power');
  const printed=fuseCards(root.deck[shove],root.deck[pull],'discount');
  await expect(page.locator('[data-refinement="power"]')).toHaveAttribute('aria-pressed','true');
  await expect(work.locator('.forge-values')).toContainText(cardRulesText(power,'zh'));
  await activate(page.locator('[data-refinement="discount"]'),touch);
  await expect(work.locator('.cost')).toHaveText(String(printed.cost));
  await expect(work.locator('.forge-values')).toContainText(cardRulesText(printed,'zh'));
  await expect(page.locator('[data-forge-result]')).toHaveText(printed.name.zh);
  expect((await savedRun(page)).deck).toEqual(root.deck);
  await activate(page.locator('[data-forge-confirm]'),touch);
  let run=await savedRun(page);
  expect(run.deck).toContainEqual(printed);
  const index=run.deck.findIndex(c=>c.id===printed.id);
  await base.selectOption(String(index));
  await page.locator('[data-forge-input="sigil"]').selectOption('ECHO');
  await activate(page.locator('[data-forge-confirm]'),touch);
  run=await savedRun(page);
  expect(run.deck[index].sigils).toHaveLength(2);
  await expect(page.locator('main')).toHaveAttribute('data-screen','map');
  await expect(page.locator('[data-room-receipt="imprint"]')).toContainText(printed.name.zh);
  const act2=nextAncientForge(await savedRun(page),2);
  expect(act2.visited.length).toBeGreaterThanOrEqual(13);
  await enterForge(page,act2,true,touch);
  await activate(page.locator('[data-forge-mode="mythic"]'),touch);
  const material=act2.deck.find(c=>c.id===printed.id)!;
  expect(material.sigils).toHaveLength(2);
  const mythic=elevateCard(material),recipe=resonanceCatalog[mythic.resonance!];
  await base.selectOption(String(act2.deck.indexOf(material)));
  await expect(page.locator('[data-forge-result]')).toHaveText(mythic.name.zh);
  await expect(work).toContainText(activeResonance(mythic)!.zh);
  await expect(work).toContainText('传奇印记槽 · 2/3');
  expect((await savedRun(page)).mythicUsed).toBeFalsy();
  await activate(page.locator('[data-forge-confirm]'),touch);
  run=await savedRun(page);
  expect(run.mythicUsed).toBe(true);
  expect(run.deck).toContainEqual(mythic);
  await expect(page.locator('[data-forge-mode="mythic"]')).toBeDisabled();
  await activate(page.locator('[data-forge-mode="imprint"]'),touch);
  await base.selectOption(String(run.deck.findIndex(c=>c.id===mythic.id)));
  const third=(['SWIFT','RETAIN','VOLT'] as const).find(id=>canImprint(mythic,id))!;
  await page.locator('[data-forge-input="sigil"]').selectOption(third);
  await expect(work).toContainText('传奇印记槽 · 3/3');
  await activate(page.locator('[data-forge-confirm]'),touch);
  const collected=(await savedRun(page)).deck.find(c=>c.id===mythic.id)!;
  expect(collected.sigils).toEqual([...mythic.sigils,third]);
  await page.reload();
  expect((await savedRun(page)).deck).toContainEqual(collected);
  await activate(page.locator('[data-open-codex]'),touch);
  await activate(page.locator('[data-codex-tab="resonances"]'),touch);
  await expect(page.locator('[data-recipe]')).toHaveCount(14);
  const entry=page.locator(`[data-recipe="${mythic.resonance}"]`);
  await expect(entry.locator('summary')).toContainText('已发现');
  await activate(entry.locator('summary'),touch);
  await expect(entry).toContainText(recipe.recipe.zh);
  const hall=page.locator(`[data-hall-card="${mythic.id}"]`);
  await expect(hall).toHaveCount(1);
  await expect(hall.locator('.mythic-art')).toBeVisible();
  await expect(hall.locator('[data-card-frame="mythic"] [data-frame-engraving="mythic"]')).toBeVisible();
  await expect(hall.locator('[data-tactic="PUSH"][data-tactic-role="primary"]')).toBeVisible();
  await expect(hall.locator('[data-tactic="PULL"][data-tactic-role="secondary"]')).toBeVisible();
  await fitsViewport(hall,page);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await expect(hall.locator('.mythic-art')).toHaveCSS('animation-name','mythic-ink');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(hall.locator('.mythic-art')).toHaveCSS('animation-name','none');
  await expect(hall).toContainText('3/3');
  for(const id of collected.sigils) await expect(hall).toContainText(sigils[id].name.zh);
  await activate(page.locator('[data-book-lang]'),touch);
  await expect(hall).toContainText(collected.name.en);
  await expect(hall).toContainText(activeResonance(mythic)!.en);
  await activate(page.locator('[data-book-lang]'),touch);
  await activate(page.locator('[data-close]'),touch);
  await activate(page.locator('[data-leave]'),touch);

  const act3=nextAncientForge(await savedRun(page),3);
  expect(act3.visited.length).toBeGreaterThanOrEqual(25);
  await enterForge(page,act3,true,touch);
  await expect(page.locator('[data-forge-mode="mythic"]')).toBeDisabled();
  await expect(page.locator('.ancient-status')).toContainText('本局传奇升华已使用');
  if(!act3.deck.some(canElevate)) await activate(page.locator('[data-forge-confirm]'),touch);
  expect((await savedRun(page)).deck.some(canElevate)).toBe(true);
  await expect(page.locator('[data-forge-mode="mythic"]')).toBeDisabled();
});
