import { expect,test,type Page } from './fixtures';
import { activate,continueBattle,submitCombatInput } from './combatInput';
import { restore,savedRun } from './runHelpers';
import { applyBotAction,nextBotAction } from '../src/engine/ai/bot';
import { sigils } from '../src/engine/cards/sigils';
import { resonanceCatalog } from '../src/engine/cards/resonances';
import { cloneCombat } from '../src/engine/combat/state';
import { endTurn } from '../src/engine/combat/resolver';
import { heroCatalog } from '../src/engine/heroes';
import { relicCatalog } from '../src/engine/relics/catalog';
import { createRun,enterRoom } from '../src/engine/run/runState';
import { shareRun } from '../src/engine/run/serialization';

test.use({reducedMotion:'reduce'});

function victoryReward(){
  const r=createRun(2654393344,'elementalist');let plays=0;
  for(let i=0;i<1800;i++){
    if(r.phase==='reward'&&r.act===3&&r.map.find(n=>n.id===r.nodeId)?.type==='boss')return shareRun(r);
    const action=nextBotAction(r,plays);
    if(action.kind==='done'||!applyBotAction(r,action))break;
    if(action.kind==='play')plays++;else if(action.kind!=='step')plays=0;
  }
  throw Error('No Act III winning reward on the ordinary route');
}
async function loseOpening(page:Page,touch:boolean){
  const r=createRun(1,'vanguard');enterRoom(r,r.map[0].id);
  for(let i=0;i<60;i++){
    const next=cloneCombat(r.combat!);endTurn(next);
    if(next.outcome==='defeat'){
      await restore(page,shareRun(r));await submitCombatInput(page,{kind:'end'},touch);await continueBattle(page,touch);
      await expect(page.locator('[data-run-ending=defeat]')).toBeVisible();return;
    }
    endTurn(r.combat!);
  }
  throw Error('No lethal opening encounter');
}

test('the winning build exposes the earned mythic first, the complete permanent deck and a real localized clipboard write',async({page,isMobile})=>{
  // Observe successful writes without requesting clipboard-read access or substituting a fake clipboard.
  await page.addInitScript(()=>{
    const write=Clipboard.prototype.writeText;
    Clipboard.prototype.writeText=async function(value:string){
      await write.call(this,value);
      document.documentElement.dataset.writtenReport=value;
    };
  });
  await page.goto('/');await restore(page,victoryReward());
  await activate(page.locator('[data-reward=skip]'),isMobile);
  const run=await savedRun(page);
  expect(run.phase).toBe('victory');
  const fused=run.deck.filter(c=>c.fusedFrom);
  const mythic=fused.find(c=>c.mythic)!;
  expect(mythic).toBeTruthy();expect(fused.length).toBeGreaterThan(3);
  const cores=[...fused.filter(c=>c.mythic),...fused.filter(c=>!c.mythic)].slice(0,3);
  const panel=page.locator('[data-build-card]'),tiles=panel.locator('[data-build-core]'),deck=panel.locator('[data-build-deck]');
  await expect(tiles).toHaveCount(3);await expect(tiles.first()).toHaveAttribute('data-build-core',mythic.id);
  await expect(tiles.first().locator('svg[data-card-frame=mythic]')).toBeVisible();
  for(let i=0;i<cores.length;i++){
    const piece=tiles.nth(i),card=cores[i];
    await expect(piece.locator('[data-tactic-role=primary]')).toHaveCount(1);
    await expect(piece.locator('[data-build-sigil]')).toHaveCount(card.sigils.length);
    if(card.resonance)await expect(piece.locator('[data-resonance]')).toHaveAttribute('data-resonance',card.resonance);
  }
  expect(await panel.locator('[data-relic-badge]').evaluateAll(els=>els.map(el=>el.getAttribute('data-relic-badge')))).toEqual(run.relics);
  await activate(deck.locator('summary'),isMobile);
  await expect(deck.locator('.pile-list>div')).toHaveCount(run.deck.length);
  for(const lang of ['zh','en'] as const){
    if(lang==='en')await activate(page.locator('[data-lang]'),isMobile);
    await expect(deck).toHaveJSProperty('open',true);
    await activate(panel.locator('[data-copy-report]'),isMobile);
    await expect(panel.locator('[data-build-copy-status]')).toHaveText(lang==='zh'?'战报已复制。':'Report copied.');
    const written=await page.locator('html').getAttribute('data-written-report');
    expect(written).toBe(await panel.locator('[data-build-report]').inputValue());
    for(const field of [heroCatalog[run.hero].name[lang],String(run.seed),mythic.name[lang],
      ...run.relics.map(id=>relicCatalog.get(id)!.name[lang]),...mythic.sigils.map(s=>sigils[s].name[lang])])expect(written).toContain(field);
    expect(written).toContain(lang==='zh'?'牌组 '+run.deck.length+' 张，融合 '+fused.length+' 张':'Deck '+run.deck.length+' · Fused '+fused.length);
    expect(written).toContain(lang==='zh'?'击败 '+run.defeated!.enemies+' 名敌人':run.defeated!.enemies+' enemies defeated');
    if(mythic.resonance)expect(written).toContain(resonanceCatalog[mythic.resonance].name[lang]);
    await expect(panel.locator('[data-build-fallback]')).toBeHidden();
  }
  expect(await savedRun(page)).toEqual(run);
});

for(const failure of ['denied','missing'] as const){
  test('a defeat with no fused card exposes a selectable plain-text report when clipboard access is '+failure,async({page,isMobile})=>{
    await page.addInitScript(mode=>{
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:mode==='missing'?undefined:{
        writeText:()=>Promise.reject(new DOMException('Clipboard access denied','NotAllowedError')),
      }});
    },failure);
    await page.goto('/');await loseOpening(page,isMobile);
    const panel=page.locator('[data-build-card]'),box=panel.locator('[data-build-report]');
    await expect(panel.locator('[data-empty-core]')).toBeVisible();await expect(panel.locator('[data-build-core]')).toHaveCount(0);
    await activate(panel.locator('[data-copy-report]'),isMobile);
    await expect(box).toBeVisible();await expect(box).toBeFocused();await expect(box).toHaveJSProperty('readOnly',true);
    const zh=await box.inputValue();
    expect(zh).toContain('远征陨落');expect(zh).toContain('生命 0/');expect(zh).toContain('核心 · 无融合牌');
    expect(await box.evaluate(el=>{const text=el as HTMLTextAreaElement;return text.value.slice(text.selectionStart,text.selectionEnd);})).toBe(zh);
    await activate(page.locator('[data-lang]'),isMobile);
    await expect(box).toBeVisible();await expect(panel.locator('[data-build-copy-status]')).toContainText('Select the report');
    expect(await box.inputValue()).toContain('Core · No fused cards');
    await activate(panel.locator('[data-copy-report]'),isMobile);
    await expect(box).toBeFocused();
    expect(await box.evaluate(el=>{const text=el as HTMLTextAreaElement;return text.selectionEnd-text.selectionStart;})).toBe((await box.inputValue()).length);
    await activate(panel.locator('[data-build-deck] summary'),isMobile);
    await expect(panel.locator('.pile-list>div')).toHaveCount((await savedRun(page)).deck.length);
  });
}
