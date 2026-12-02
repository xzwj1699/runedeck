import { expect, type Locator, type Page } from './fixtures';
import type { CombatInput } from '../src/engine/combat/input';

export async function activate(control:Locator,touch:boolean):Promise<void> {
  if(touch) await control.tap();
  else {await control.focus();await control.press('Enter');}
}

export async function continueBattle(page:Page,touch:boolean):Promise<void>{
  const action=page.locator('[data-battle-result] [data-battle-continue]');
  await expect(action).toBeVisible();
  await activate(action,touch);
}

/** Use the normal number, target and confirmation controls. Touch always previews before committing. */
export async function submitCombatInput(page:Page,input:CombatInput,touch:boolean):Promise<void> {
  if(input.kind==='discard-charm') {
    await activate(page.locator('[data-charm-slot="'+input.slot+'"]'),touch);
    await activate(page.locator('[data-charm-discard="'+input.slot+'"]'),touch);
    return;
  }
  if(input.kind==='charm') {
    const slot=page.locator('[data-charm-slot="'+input.slot+'"]');
    const cell=page.locator('[data-cell="'+(input.pos.y*5+input.pos.x)+'"]');
    if(touch) {
      await slot.tap();
      await cell.tap(); await cell.tap();
    } else {
      await page.keyboard.press('c');
      for(let i=0;i<input.slot;i++) await page.keyboard.press('ArrowRight');
      await expect(slot).toBeFocused();
      await page.keyboard.press('Enter');
      for(let n=0;n<15 && !(await cell.getAttribute('class'))?.split(' ').includes('aim');n++) await page.keyboard.press('ArrowRight');
      await expect(cell).toHaveClass(/\baim\b/);
      await page.keyboard.press('Enter');
    }
    return;
  }
  if(input.kind==='undo-approach') {
    await page.keyboard.press('z');return;
  }
  if(input.kind==='approach') {
    const card=page.locator('[data-card="'+input.index+'"]');
    if(touch)await card.tap();else await card.click();
    const cell=page.locator('[data-cell="'+(input.pos.y*5+input.pos.x)+'"]');
    if(touch)await cell.tap();else await cell.click();
    return;
  }
  if(input.kind==='reset') {
    if(touch) await page.locator('[data-turn-reset]').tap();
    else await page.keyboard.press('r');
    return;
  }
  if(input.kind==='end') {
    if(touch) await page.locator('[data-end]').tap();
    else await page.keyboard.press('e');
    await expect(page.locator('[data-recording-status]')).toHaveCount(0);
    await expect(page.locator('[data-enemy-sequence]')).toHaveCount(0);
    return;
  }
  const cell=page.locator('[data-cell="'+(input.pos.y*5+input.pos.x)+'"]');
  if(input.kind==='step') {
    const current=Number(await page.locator('[data-cell]:has([data-unit="hero"])').getAttribute('data-cell'));
    const direction=new Map([[1,['d','right']],[-1,['a','left']],[5,['s','down']],[-5,['w','up']] ])
      .get(input.pos.y*5+input.pos.x-current);
    if(!direction) throw new Error('Step must move one cell');
    if(touch) {
      const control=page.locator('[data-step-direction="'+direction[1]+'"]');
      await control.tap();await control.tap();
    } else await page.keyboard.press(direction[0]);
    return;
  }
  if(touch) {
    await page.locator('[data-card="'+input.index+'"]').tap();
    if(await cell.evaluate(el=>el.matches('.legal.step-enable'))){
      const direct=page.locator('[data-direct-aim]:enabled');
      if(await direct.count())await direct.tap();
    }
    const square=String.fromCharCode(65+input.pos.x)+(input.pos.y+1);
    const confirmed=new RegExp('^(?:再?点 '+square+' 出牌|Tap '+square+' (?:again )?to play)$');
    const hint=page.locator('.touch-aim-hint');
    const alreadyAimed=await cell.evaluate(el=>el.classList.contains('aim')) && confirmed.test(await hint.innerText());
    await cell.tap();
    if(!alreadyAimed){
      await expect(hint).toBeVisible();
      await expect(hint).toHaveText(confirmed);
      await cell.tap();
    }
  } else {
    await page.keyboard.press(String(input.index+1));
    for(let n=0;n<15 && !(await cell.getAttribute('class'))?.split(' ').includes('aim');n++) await page.keyboard.press('ArrowRight');
    await expect(cell).toHaveClass(/\baim\b/);
    await page.keyboard.press('Enter');
  }
}
