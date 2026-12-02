import { continueBattle } from './combatInput';
import { test, expect, type Page, type Locator } from './fixtures';
import { activate, submitCombatInput } from './combatInput';
import { savedRun } from './runHelpers';
import type { CombatState } from '../src/engine/combat/state';
import type { HeroId } from '../src/engine/cards/types';
import type { CombatInput } from '../src/engine/combat/input';
import { chooseCombatAction } from '../src/engine/ai/tactics';
import { importReplay } from '../src/engine/replay/recording';

async function startBattle(page:Page, hero:HeroId, touch:boolean) {
  await page.goto('/');
  await page.locator('[data-seed]').fill('0');
  await activate(page.locator('[data-new]'),touch);
  await page.locator('label:has([data-hero="'+hero+'"])').click();
  await activate(page.locator('[data-start]'),touch);
  await activate(page.locator('[data-node]:enabled'),touch);
}
const persisted=(page:Page)=>page.evaluate(()=>localStorage.getItem('runedeck.run.v1'));
const combat=async(page:Page)=>(await savedRun(page)).combat!;
function position(s:CombatState) {
  return {turn:s.turn,hand:s.hand,draw:s.drawPile,discard:s.discardPile,units:s.units,tiles:s.tiles,rng:s.rng,
    energy:s.energy,steps:s.freeSteps,log:s.log,relics:s.relicCharges};
}

test('回钩触发回洗后重置，刷新仍保留本战唯一额度，重走抽出同一张牌',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await startBattle(page,'vanguard',touch);
  await submitCombatInput(page,{kind:'end'},touch);
  const opening=await combat(page);
  expect(opening.turn).toBe(2);
  const handBefore=await page.locator('.hand-cards [data-card] strong').allTextContents();
  const step:CombatInput={kind:'step',pos:{x:2,y:1}};
  const hook:CombatInput={kind:'play',index:0,cardId:'pull',pos:{x:3,y:1}};
  async function pullAndReshuffle() {
    await submitCombatInput(page,step,touch);
    await submitCombatInput(page,hook,touch);
    await expect(page.locator('[data-cell="7"] [data-unit="hero"]')).toBeVisible();
  }
  await pullAndReshuffle();
  const first=await combat(page);
  expect(first.rng).not.toBe(opening.rng);
  expect(first.hand).not.toEqual(opening.hand);
  const handAfter=await page.locator('.hand-cards [data-card] strong').allTextContents();
  await page.reload();
  const reset=page.locator('[data-turn-reset]');
  await expect(reset).toBeEnabled();
  await submitCombatInput(page,{kind:'reset'},touch);
  expect(position(await combat(page))).toEqual(position(opening));
  await expect(page.locator('[data-cell="6"] [data-unit="hero"]')).toBeVisible();
  await expect(page.locator('.hand-cards [data-card] strong')).toHaveText(handBefore);
  await page.reload();
  await expect(reset).toBeDisabled();
  await pullAndReshuffle();
  await expect(page.locator('.hand-cards [data-card] strong')).toHaveText(handAfter);
  expect(position(await combat(page))).toEqual(position(first));
  const saved=await persisted(page);
  if(touch) {
    await reset.scrollIntoViewIfNeeded();
    const box=await reset.boundingBox();
    await page.touchscreen.tap(box!.x+box!.width/2,box!.y+box!.height/2);
  } else await page.keyboard.press('r');
  expect(await persisted(page)).toBe(saved);
  await submitCombatInput(page,{kind:'end'},touch);
  await expect(page.locator('.turn b')).toHaveText('03');
  await expect(reset).toBeDisabled();

  let played=0;
  for(let n=0;n<45;n++) {
    const state=(await savedRun(page)).combat;
    if(!state || state.outcome!=='active') break;
    const choice=chooseCombatAction(state,played);
    if(choice.kind==='end') {
      expect(choice.guarded).toBe(false);
      await submitCombatInput(page,{kind:'end'},touch); played=0;
    } else if(choice.kind==='play') {
      await submitCombatInput(page,{...choice,cardId:state.hand[choice.index].id},touch); played++;
    } else await submitCombatInput(page,choice,touch);
  }
  await continueBattle(page,touch);
  await expect(page.locator('main')).toHaveAttribute('data-screen','reward');
  await activate(page.locator('[data-replays]'),touch);
  await activate(page.locator('[data-replay-export]'),touch);
  const archive=importReplay(await page.locator('[data-replay-code]').inputValue());
  expect(archive?.actions.slice(0,7)).toEqual([{kind:'end'},step,hook,{kind:'reset'},step,hook,{kind:'end'}]);
  expect(archive?.actions.filter(a=>a.kind==='reset')).toHaveLength(1);
  // Step through both sides of the rewind in the real player.
  const next=page.locator('[data-replay-next]'),board=page.locator('[data-replay-board]');
  for(let i=0;i<3;i++) await activate(next,touch);
  await expect(board.locator('[data-cell="7"] [data-unit="hero"]')).toBeVisible();
  await activate(next,touch);
  await expect(page.locator('.replay-readout')).toContainText('重置本回合');
  await expect(board.locator('[data-cell="6"] [data-unit="hero"]')).toBeVisible();
  await activate(next,touch);
  await expect(board.locator('[data-cell="7"] [data-unit="hero"]')).toBeVisible();
  await activate(page.locator('dialog [data-close]'),touch);
  await activate(page.locator('[data-reward="skip"]'),touch);
  await activate(page.locator('[data-room-type="battle"]:enabled').first(),touch);
  await expect(page.locator('.turn b')).toHaveText('01');
  await expect(reset).toBeEnabled();
});

test('种子0连续超导累加两次，刷新接续当回合计数，下回合重新从一开始',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await startBattle(page,'elementalist',touch);
  const target={x:3,y:1};
  await submitCombatInput(page,{kind:'step',pos:{x:0,y:1}},touch);
  await expect(page.locator('[data-combo-count]')).toHaveCount(0);
  const announce=(n:number)=>expect(page.locator('[data-combo-count="'+n+'"][role="status"]')).toHaveText('连击 · COMBO ×'+n);
  const play=async(id:string)=>{
    const before=await combat(page);
    const index=before.hand.findIndex(c=>c.id===id);
    expect(index).toBeGreaterThanOrEqual(0);
    await submitCombatInput(page,{kind:'play',index,cardId:id,pos:target},touch);
  };
  await play('rime-stitch');
  await announce(1);
  await page.reload();
  await play('copper-stitch');
  await announce(2);
  const state=await combat(page);
  expect(state.log.filter(e=>e.kind==='reaction').map(e=>e.detail)).toEqual(['SUPERCONDUCT','SUPERCONDUCT']);
  await submitCombatInput(page,{kind:'end'},touch);
  await play('rime-stitch');
  await announce(1);
});

async function puzzle(page:Page,id:string,touch:boolean) {
  await page.goto('/');
  const list=page.locator('[data-puzzle-list]');
  if(await list.count()) await activate(list,touch);
  else await activate(page.locator('[data-puzzles]'),touch);
  await activate(page.locator('[data-puzzle="'+id+'"]'),touch);
}

async function aim(page:Page,index:number,at:number,touch:boolean) {
  const target=page.locator('[data-cell="'+at+'"]');
  if(touch) {
    await page.locator('[data-card="'+index+'"]').tap();
    await target.tap();
  } else {
    await page.keyboard.press(String(index+1));
    for(let i=0;i<15 && !(await target.getAttribute('class'))?.split(' ').includes('aim');i++)
      await page.keyboard.press('ArrowRight');
  }
  await expect(target).toHaveClass(/\baim\b/);
}

async function stripe(target:Locator,kind:'hp'|'block',from:number,to:number) {
  const band=target.locator('[data-vital-stripe="'+kind+'"]');
  await expect(band).toBeVisible();
  await expect(band).toHaveAttribute('data-before',String(from));
  await expect(band).toHaveAttribute('data-after',String(to));
  const measure=await band.evaluate(b=>{
    const bar=b.parentElement!,track=bar.getBoundingClientRect(),fill=b.getBoundingClientRect();
    return {css:getComputedStyle(b).backgroundImage,left:fill.left-track.left,width:fill.width,
      total:track.width,max:Number(bar.getAttribute('data-max'))};
  });
  expect(measure.css).toMatch(/repeating-linear-gradient/);
  expect(Math.abs(measure.left-measure.total*Math.min(from,to)/measure.max)).toBeLessThan(1);
  expect(Math.abs(measure.width-measure.total*Math.abs(from-to)/measure.max)).toBeLessThan(1);
}

test('30点护盾与17点生命的预览分别画出损失斜纹，最后一击标出斩杀',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  await puzzle(page,'p12',touch);
  const target=page.locator('[data-cell="8"]'),pos={x:3,y:1};
  const hp=target.locator('[data-hp-bar]'),block=target.locator('[data-block-bar]');
  await expect(hp).toHaveAttribute('data-current','17');
  await expect(block).toHaveAttribute('data-current','30');
  await submitCombatInput(page,{kind:'play',index:0,cardId:'rime-script',pos},touch);
  await aim(page,0,8,touch);
  await stripe(target,'hp',17,10);
  await stripe(target,'block',30,0);
  await expect(target).not.toHaveAttribute('data-lethal-preview','');
  await expect(target.locator('[data-unit]')).toHaveAttribute('data-hp','17');
  if(touch) await target.tap(); else await page.keyboard.press('Enter');
  await expect(hp).toHaveAttribute('data-current','10');
  await expect(block).toHaveAttribute('data-current','0');
  await aim(page,0,8,touch);
  await stripe(target,'hp',10,0);
  await expect(target).toHaveAttribute('data-lethal-preview','');
  await expect(page.locator('.aim-readout')).toContainText('斩杀');
  if(touch) await target.tap(); else await page.keyboard.press('Enter');
  await continueBattle(page,touch);
  await expect(page.locator('[data-puzzle-result="won"]')).toBeVisible();
  await expect(target.locator('[data-unit]')).toHaveCount(0);
});

test('棋子用四色和不同图形标出状态，融合牌关键词可用键盘或触屏双语查看',async({page},info)=>{
  const touch=!!info.project.use.hasTouch;
  const geometry=new Set<string>();
  async function inspectStatus(cell:number,id:string,label:string,stacks:number,hue:(r:number,g:number,b:number)=>boolean) {
    const square=page.locator('[data-cell="'+cell+'"]'),symbol=square.locator('[data-status="'+id+'"]');
    await expect(symbol).toBeVisible();
    await expect(symbol).toHaveAttribute('data-stacks',String(stacks));
    await expect(symbol.locator('b')).toHaveText(String(stacks));
    await expect(square).toHaveAccessibleName(new RegExp(label+' '+stacks));
    const rgb=await symbol.evaluate(el=>getComputedStyle(el).color.match(/\d+/g)!.map(Number));
    expect(hue(rgb[0],rgb[1],rgb[2]),id+' color is '+rgb.join(',')).toBe(true);
    geometry.add(await symbol.locator('svg').innerHTML());
  }
  const target={x:3,y:1};
  await puzzle(page,'p05',touch);
  await submitCombatInput(page,{kind:'play',index:1,cardId:'ember-stitch',pos:target},touch);
  await inspectStatus(8,'burn','灼烧',1,(r,g,b)=>r>g && g>b);
  await puzzle(page,'p12',touch);
  await submitCombatInput(page,{kind:'play',index:0,cardId:'rime-script',pos:target},touch);
  await inspectStatus(8,'chill','冰缓',1,(r,g,b)=>b>g && g>r);
  await submitCombatInput(page,{kind:'play',index:0,cardId:'spark-script',pos:target},touch);
  await inspectStatus(8,'vulnerable','易伤',2,(r,g,b)=>b>r && r>g);
  const hp=page.locator('[data-cell="8"] [data-hp-bar]');
  const committedHP=await hp.getAttribute('data-current');
  await page.reload();
  await inspectStatus(8,'vulnerable','易伤',2,(r,g,b)=>b>r && r>g);
  await expect(hp).toHaveAttribute('data-current',committedHP!);
  await puzzle(page,'p18',touch);
  await inspectStatus(0,'poison','中毒',1,(r,g,b)=>g>r && r>b);
  expect(geometry.size).toBe(4);
  await puzzle(page,'p16',touch);
  if(touch) await page.locator('[data-card="0"]').tap();
  else await page.keyboard.press('1');
  const terms=page.locator('[data-card-keywords]');
  const range=terms.locator('[data-keyword="range:RANGED_2_4"]');
  const sigil=terms.locator('[data-keyword="sigil:PIERCE"]');
  const resonance=terms.locator('[data-keyword="resonance:blink-blade"]');
  await expect(range).toBeVisible();
  await expect(sigil).toContainText('穿甲');
  await expect(resonance).toContainText('影袭突进');
  const before=await resonance.innerText();
  const attempt=()=>page.evaluate(()=>localStorage.getItem('runedeck.puzzle.v1'));
  const saved=await attempt();
  await activate(page.locator('[data-lang]'),touch);
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await expect(sigil).toContainText(/pierce/i);
  await expect(resonance).toContainText(/blinkblade/i);
  expect(await resonance.innerText()).not.toBe(before);
  expect(await attempt()).toBe(saved);
  const mast=await page.evaluate(()=>{
    const viewport=document.documentElement.clientWidth;
    const fits=[...document.querySelectorAll('.header-actions button')].every(el=>{
      const rect=el.getBoundingClientRect();
      return rect.width>0 && rect.left>=0 && rect.right<=viewport;
    });
    return {fits,width:viewport,documentWidth:document.documentElement.scrollWidth};
  });
  expect(mast.documentWidth).toBe(mast.width);
  expect(mast.fits).toBe(true);
});
