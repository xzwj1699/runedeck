import { test,expect } from './fixtures';
import { restore,savedRun } from './runHelpers';
import { activate } from './combatInput';
import { walkRift } from '../test-support/riftWalk';
import { shareRun } from '../src/engine/run/serialization';

interface Chapter { opening:string; before:string; node:string; boss:string }
function chapters(seed:number):Chapter[] {
  const route:Chapter[]=[];
  walkRift(seed,(run,action)=>{
    const i=run.act-1;
    if(run.phase==='map' && !route[i]) route[i]={opening:shareRun(run),before:'',node:'',boss:''};
    if(action.kind==='enter' && run.map.find(n=>n.id===action.id)?.type==='boss'){
      route[i].before=shareRun(run);route[i].node=action.id;
    }
    const boss=run.combat?.units.find(u=>u.boss);
    if(boss) route[i].boss=boss.templateId;
  });
  return route;
}

for(const seed of [0,9]) test(`seed ${seed} advertises the actual boss from each chapter entrance through the rift`,async({page,isMobile})=>{
  const route=chapters(seed);
  expect(route).toHaveLength(4);
  await page.goto('/');
  for(const room of route){
    await restore(page,room.opening);
    const preview=page.locator('[data-map-boss="'+room.boss+'"]');
    await expect(preview).toBeVisible();
    await expect(preview.locator('svg.token')).toHaveAttribute('data-portrait',room.boss);
    const counter=await preview.locator('[data-boss-counter]').innerText();
    const name=await preview.locator('strong').innerText();
    const original=await savedRun(page),door=page.locator('[data-node="'+room.node+'"]');
    async function inspectMarker(){
      if(original.act===4) return;
      const thumb=door.locator('b svg.token');
      await expect(thumb).toHaveAttribute('data-portrait',room.boss);
      const title=await door.getAttribute('title');
      expect(title).toContain(await preview.locator('strong').innerText());
      expect(title).toContain(await preview.locator('[data-boss-counter]').innerText());
      expect(await door.getAttribute('aria-label')).toContain(title);
      const bounds=await thumb.evaluate(el=>{
        const r=el.getBoundingClientRect(),frame=el.closest('b')!.getBoundingClientRect();
        const neighbor=document.querySelector('.map-node[data-room-type="battle"] b')!.getBoundingClientRect();
        return {width:r.width,height:r.height,frameWidth:frame.width,frameHeight:frame.height,
          otherWidth:neighbor.width,otherHeight:neighbor.height};
      });
      expect(bounds.width).toBeGreaterThan(20);expect(bounds.height).toBeGreaterThan(20);
      expect(bounds.frameWidth).toBeCloseTo(bounds.otherWidth,1);expect(bounds.frameHeight).toBeCloseTo(bounds.otherHeight,1);
      expect(bounds.width).toBeLessThanOrEqual(bounds.frameWidth+.5);expect(bounds.height).toBeLessThanOrEqual(bounds.frameHeight+.5);
    }
    await inspectMarker();
    await activate(page.locator('[data-lang]'),isMobile);
    expect(await preview.locator('[data-boss-counter]').innerText()).not.toBe(counter);
    expect((await savedRun(page)).rng).toBe(original.rng);
    await inspectMarker();
    await activate(page.locator('[data-lang]'),isMobile);
    await restore(page,room.before);
    await page.reload();
    await expect(preview.locator('strong')).toHaveText(name);
    await expect(preview.locator('[data-boss-counter]')).toHaveText(counter);
    await activate(door,isMobile);
    await expect(page.locator('[data-boss-intro="'+room.boss+'"]')).toContainText(name);
    expect((await savedRun(page)).combat!.units.find(u=>u.boss)?.templateId).toBe(room.boss);
  }
});
