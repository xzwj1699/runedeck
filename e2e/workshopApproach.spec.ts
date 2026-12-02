import {test,expect} from './fixtures';
import {activate,continueBattle,submitCombatInput} from './combatInput';

for(const warm of [false,true]){
  test(`工坊${warm?'已有':'首次加载'}战斗控制器时，一击确认已瞄准的终击，保留结语`,async({page},info)=>{
    const touch=!!info.project.use.hasTouch;
    await page.goto('/');
    await activate(page.locator('[data-puzzles]'),touch);
    if(warm){
      await activate(page.locator('[data-puzzle="p01"]'),touch);
      await expect(page.locator('[data-card="0"]')).toBeVisible();
      await activate(page.locator('[data-puzzle-list]'),touch);
    }
    await activate(page.locator('[data-workshop]'),touch);
    await activate(page.locator('[data-ws-verify]'),touch);
    await expect(page.locator('[data-ws-status="solved"]')).toBeVisible();
    await activate(page.locator('[data-ws-play]'),touch);
    const card=page.locator('[data-card="0"]');
    await expect(card).toBeVisible();
    if(touch){
      await expect(card).toHaveAttribute('aria-pressed','false');
      await expect(page.locator('[data-battle-table] h1')).toBeFocused();
    }else await expect(card).toBeFocused();

    await submitCombatInput(page,{kind:'approach',index:0,cardId:'strike',pos:{x:2,y:1}},touch);
    const aim=page.locator('[data-cell="8"]');
    await expect(aim).toHaveAttribute('data-approach-target','');
    await expect(aim).toHaveAttribute('data-lethal-preview','');
    if(touch)await expect(page.locator('.touch-aim-hint')).toHaveText('点 D2 出牌');
    await submitCombatInput(page,{kind:'play',index:0,cardId:'strike',pos:{x:3,y:1}},touch);
    await expect(page.locator('[data-battle-result="victory"]')).toBeVisible();
    await expect(page.locator('[data-ws-result]')).toHaveCount(0);
    await continueBattle(page,touch);
    await expect(page.locator('[data-ws-result="won"]')).toBeVisible();
  });
}
