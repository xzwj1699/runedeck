import { test, expect } from './fixtures';
import { savedRun } from './runHelpers';
import { cloneCombat } from '../src/engine/combat/state';
import { playCard } from '../src/engine/combat/resolver';

for (const move of ['strike','rewind'] as const) {
  test('折光沙漏留下的残影可在刷新后' + (move === 'strike' ? '复刻真实伤害' : '作为回溯落点'), async ({page}, info) => {
    const touch = !!info.project.use.hasTouch;
    await page.goto('/');
    await page.locator('[data-seed]').fill('0');
    await page.locator('[data-new]').click();
    await page.locator('label:has([data-hero="chronoblade"])').click();
    await page.locator('[data-start]').click();
    await page.locator('[data-node]:enabled').click();
    if (touch) {
      const dest = page.locator('[data-cell="7"]');
      await dest.tap();
      await expect(page.locator('.aim-readout')).toContainText('留影');
      await dest.tap();
    } else await page.keyboard.press('d');
    await expect(page.locator('[data-afterimage-cell="1"]')).toHaveAttribute('data-cell','6');
    await page.reload();
    await expect(page.locator('[data-afterimage-panel] summary')).toContainText('B2');

    const before = (await savedRun(page)).combat!;
    const index = before.hand.findIndex(c => c.id === (move === 'strike' ? 'split-second-cut' : 'rewind-guard'));
    const destination = {x:move === 'strike' ? 3 : 1, y:1};
    const after = cloneCombat(before);
    expect(playCard(after,index,destination)).toBe(true);
    const event = after.log.slice(before.log.length).find(e => e.kind === 'afterimage' && e.detail === move);
    expect(event).toBeDefined();
    const cell = page.locator('[data-cell="' + (destination.x + 5) + '"]');
    if (touch) {
      await page.locator('[data-card="'+index+'"]').tap();
      await cell.tap();
    } else {
      await page.keyboard.press(String(index + 1));
      for (let i=0; i<15 && !(await cell.getAttribute('class'))?.split(' ').includes('aim'); i++) {
        await page.keyboard.press('ArrowRight');
      }
    }
    await expect(page.locator('[data-afterimage-path="'+move+'"]')).toHaveCount(1);
    const preview = page.locator('.aim-readout');
    await expect(preview).toContainText(move === 'rewind' ? '回溯 C2→B2' : '残影复刻 B2→D2');
    if (move === 'strike') await expect(preview).toContainText('生命 -' + event!.amount);
    if (touch) await cell.tap();
    else await page.keyboard.press('Enter');
    await expect(page.locator('[data-afterimage-cell]')).toHaveCount(0);
    expect((await savedRun(page)).combat).toEqual(after);
  });
}
