import { test,expect,type Locator } from './fixtures';
import { activate } from './combatInput';
import { restore,savedRun } from './runHelpers';
import { applyBotAction,nextBotAction } from '../src/engine/ai/bot';
import { affixes } from '../src/engine/combat/enemies/intentGeometry';
import { createRun,availableNodes } from '../src/engine/run/runState';
import { shareRun } from '../src/engine/run/serialization';
import type { Affix } from '../src/engine/types';

test.use({reducedMotion:'reduce'});

function beforeElite(seed:number,act:number){
  const run=createRun(seed,'elementalist');
  let plays=0;
  for(let i=0;i<2200;i++){
    const node=run.act===act ? availableNodes(run).find(n=>n.type==='elite') : undefined;
    if(node) return {code:shareRun(run),node:node.id};
    const action=nextBotAction(run,plays);
    if(action.kind==='done' || !applyBotAction(run,action)) break;
    if(action.kind==='play') plays++;
    else if(action.kind!=='step') plays=0;
  }
  throw Error('No elite room available on this route');
}
function figure(svg:Locator){
  return svg.evaluate(el=>Array.from(el.querySelectorAll('path'),path=>path.getAttribute('d')));
}

const rooms:{seed:number;act:number;id:string;affix:Affix}[]=[
  {seed:4,act:1,id:'powder-chief',affix:'volatile'},
  {seed:0,act:2,id:'coil-marshal',affix:'armored'},
  {seed:0,act:3,id:'umbra-duelist',affix:'barbed'},
];
for(const room of rooms) test(`Act ${room.act} · the ${room.affix} crown identifies the actual elite on its tile, in intel and in the codex`,async({page,isMobile},info)=>{
  const before=beforeElite(room.seed,room.act);
  await page.goto('/');
  await restore(page,before.code);
  await activate(page.locator('[data-node="'+before.node+'"]'),isMobile);
  const state=(await savedRun(page)).combat!,elite=state.units.find(u=>u.affix===room.affix)!;
  expect(elite.templateId).toBe(room.id);
  const cell=page.locator('.tile[data-inspect="'+elite.id+'"]'),badge=cell.locator('[data-elite-badge="'+room.affix+'"]');
  const portrait=cell.locator('[data-portrait="'+elite.templateId+'"]');
  const side=page.locator('.enemy-row[data-inspect="'+elite.id+'"]');
  const readout=page.locator('.threat-readout'),rules=affixes[room.affix];
  await expect(badge).toBeVisible();
  await expect(cell).toHaveAccessibleName(new RegExp(rules.name.zh));
  expect(await figure(side.locator('svg.token'))).toEqual(await figure(portrait));
  const guard=state.units.find(u=>u.kind==='enemy' && u.id!==elite.id)!;
  const guardTile=page.locator('.tile[data-inspect="'+guard.id+'"]');
  await expect(guardTile.locator('[data-elite-badge]')).toHaveCount(0);
  expect(await figure(guardTile.locator('svg.token'))).not.toEqual(await figure(portrait));
  const badgeBox=await badge.evaluate(el=>{
    const b=el.getBoundingClientRect(),tile=el.closest('.tile')!;
    const obstacles=Array.from(tile.querySelectorAll('.intent-marker,.unit-vitals,.unit-statuses,.ground-label'));
    return {width:b.width,height:b.height,overlap:obstacles.filter(o=>{
      const r=o.getBoundingClientRect();
      return b.left<r.right && b.right>r.left && b.top<r.bottom && b.bottom>r.top;
    }).map(o=>o.className)};
  });
  expect(badgeBox.width).toBeGreaterThanOrEqual(17);expect(badgeBox.height).toBeGreaterThanOrEqual(13);
  expect(badgeBox.overlap).toEqual([]);
  if(isMobile) await cell.tap();else await badge.hover();
  await expect(readout).toContainText(rules.description.zh);
  await activate(page.locator('[data-lang]'),isMobile);
  if(isMobile) await cell.tap();else {
    const i=elite.pos.y*5+elite.pos.x,fromLeft=elite.pos.x>0;
    await page.locator('[data-cell="'+(i+(fromLeft?-1:1))+'"]').focus();
    await page.keyboard.press(fromLeft?'Shift+ArrowRight':'Shift+ArrowLeft');
    await expect(cell).toBeFocused();
  }
  await expect(readout).toContainText(rules.description.en);
  expect(await readout.evaluate((el,description)=>{
    const text=el.firstChild,area=el.closest('.battle-readouts')!.getBoundingClientRect();
    const begin=text?.textContent?.indexOf(description)??-1;
    if(!text || begin<0) return false;
    const range=document.createRange();range.setStart(text,begin);range.setEnd(text,begin+description.length);
    return [...range.getClientRects()].every(line=>line.top>=area.top-.5 && line.bottom<=area.bottom+.5);
  },rules.description.en),'Every line of the English affix rule fits inside the readout').toBe(true);
  await info.attach('elite-board',{body:await page.locator('.grid').screenshot(),contentType:'image/png'});
  // A selected card must keep its exact aim preview while inspecting the elite's passive.
  if(isMobile) await page.locator('[data-card="0"]').tap();else await page.keyboard.press('1');
  if(isMobile) await cell.tap();else await cell.hover();
  await expect(readout).toContainText(rules.name.en);
  await expect(page.locator('.aim-readout')).toContainText(state.hand[0].name.en);
  expect((await savedRun(page)).combat).toEqual(state);
  await activate(page.locator('[data-open-codex]'),isMobile);
  await page.locator('[data-codex-category]').selectOption('enemy');
  await page.locator('[data-codex-search]').fill(elite.name.en);
  const entry=page.locator('[data-entry="enemy:'+elite.templateId+'"]');
  await expect(entry).toBeVisible();
  const art=entry.locator('svg[data-portrait="'+elite.templateId+'"]');
  await expect(art).toBeVisible();
  expect(await figure(art)).toEqual(await figure(portrait));
});
