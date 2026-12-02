import {test,expect} from './fixtures';
import {activate} from './combatInput';
import {firstBranch,restore,savedRun} from './runHelpers';
import {availableNodes,enterRoom,type RunState} from '../src/engine/run/runState';
import {eventCatalog} from '../src/engine/run/events';
import {shareRun} from '../src/engine/run/serialization';
import {charmCatalog} from '../src/engine/charms/catalog';

function charmEncounter():RunState {
  for(let seed=0;seed<100;seed++){
    const run=firstBranch(seed);
    const choice=availableNodes(run).find(node=>node.type==='event');
    if(!choice || !enterRoom(run,choice.id))continue;
    if(eventCatalog.get(run.eventId!)?.choices.some(c=>c.outcome.charm)) return run;
  }
  throw new Error('No charm event among the first 100 expedition seeds');
}

test('full event belt supports keyboard or touch discard, restores the choice immediately and saves the reward',async({page},info)=>{
  const run=charmEncounter(),event=eventCatalog.get(run.eventId!)!;
  run.belt=['purify-stone','stride-stone','energy-stone'];
  const index=event.choices.findIndex(c=>c.outcome.charm),charm=charmCatalog.get(event.choices[index].outcome.charm!)!;
  const touch=!!info.project.use.hasTouch;
  await page.goto('/');await restore(page,shareRun(run));
  const reward=page.locator(`[data-event="${index}"]`);
  await expect(reward).toBeDisabled();
  await expect(reward).toHaveAccessibleDescription('符石腰带已满，可先在上方弃置 1 枚符石以腾出空槽。');
  await activate(page.locator('[data-lang]'),touch);
  await expect(reward).toHaveAccessibleDescription(/Discard one charm from the belt above/);
  await activate(page.locator('[data-event-manage-belt]'),touch);
  const discard=page.locator('[data-charm-discard="0"]');
  await expect(discard).toBeFocused();await activate(discard,touch);
  await expect(reward).toBeEnabled();await expect(reward).toBeFocused();
  await expect(page.locator('#event-belt-hint')).toHaveCount(0);
  const freed=await savedRun(page);expect(freed.phase).toBe('event');expect(freed.rng).toBe(run.rng);
  expect(freed.belt).toEqual(['stride-stone','energy-stone']);
  await page.reload();await expect(reward).toBeEnabled();await activate(reward,touch);
  await expect(page.locator('[data-room-receipt="event"]')).toContainText(charm.name.en);
  expect((await savedRun(page)).belt).toEqual([...freed.belt!,charm.id]);
});
