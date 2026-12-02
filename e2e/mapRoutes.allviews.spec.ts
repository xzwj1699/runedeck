import {test,expect,type Page,type Locator} from './fixtures';
import {firstBranch,restore,savedRun} from './runHelpers';
import {shareRun} from '../src/engine/run/serialization';
import {availableNodes} from '../src/engine/run/runState';
import type {MapNode} from '../src/engine/run/mapGen';

// Enumerate complete start-to-boss paths containing this room, independently of the production traversal.
function allPathsThrough(nodes:MapNode[],id:string){
  const start=nodes.find(n=>n.row===0)!,byId=new Map(nodes.map(n=>[n.id,n]));
  const up=new Set<string>(),down=new Set<string>(),edgesUp=new Set<string>(),edgesDown=new Set<string>();
  function visit(path:string[]){
    const next=byId.get(path[path.length-1])!.next;
    if(next.length){for(const n of next) visit([...path,n]);return;}
    const pivot=path.indexOf(id);
    if(pivot<0) return;
    path.forEach((node,i)=>{
      if(i!==pivot) (i<pivot?up:down).add(node);
      if(i+1<path.length) (i<pivot?edgesUp:edgesDown).add(node+'>'+path[i+1]);
    });
  }
  visit([start.id]);
  return {focus:[id],up:[...up].sort(),down:[...down].sort(),edgesUp:[...edgesUp].sort(),edgesDown:[...edgesDown].sort()};
}

async function routeMatches(page:Page,nodes:MapNode[],id:string){
  const chart=page.locator('.chart-scroll');
  const expected=allPathsThrough(nodes,id);
  await expect(chart).toHaveAttribute('data-inspected',id);
  expect(await chart.evaluate(el=>{
    const group=(selector:string)=>Array.from(el.querySelectorAll<HTMLElement|SVGElement>(selector),
      n=>n.dataset.node??n.dataset.from+'>'+n.dataset.to).sort();
    return {focus:group('[data-node][data-route=focus]'),up:group('[data-node][data-route=up]'),down:group('[data-node][data-route=down]'),
      edgesUp:group('line[data-route=up]'),edgesDown:group('line[data-route=down]')};
  })).toEqual(expected);
}
async function pointOn(node:Locator){
  await node.scrollIntoViewIfNeeded();
  const box=await node.boundingBox();
  return {x:box!.x+box!.width/2,y:box!.y+box!.height/2};
}

test('星图任意节点的全部上下游分支与连线均吻合，查看时不进房',async({page,isMobile})=>{
  const run=firstBranch(14);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');await restore(page,shareRun(run));
  const before=await savedRun(page),chart=page.locator('.chart-scroll'),anchor=page.locator('[data-map-anchor]');
  await page.locator('[data-lang]').click();
  await expect(page.locator('[data-legend-room=event]')).toHaveText('?Event');
  const symbols=page.locator('.room-symbols');
  expect(await symbols.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('[data-lang]').click();
  await expect(chart.locator('[data-node]:enabled')).toHaveCount(availableNodes(run).length);
  const legend=page.locator('[data-legend-room]');
  await expect(legend).toHaveCount(8);
  expect(await symbols.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  const labelBounds=await legend.evaluateAll(list=>list.map(el=>el.getBoundingClientRect().top));
  expect(Math.max(...labelBounds)-Math.min(...labelBounds)).toBeLessThan(1);
  const inspect=run.map.find(n=>n.row===5&&n.lane===3)!;
  const offPath=page.locator('[data-node="'+inspect.id+'"]');
  await expect(offPath).toBeDisabled();
  const pos=await pointOn(offPath);
  if(isMobile) await page.touchscreen.tap(pos.x,pos.y);
  else await offPath.hover();
  await routeMatches(page,run.map,inspect.id);
  const inks=await chart.evaluate(el=>['up','down'].map(side=>{
    const style=getComputedStyle(el.querySelector('line[data-route="'+side+'"]')!);
    return [style.stroke,style.strokeDasharray];
  }));
  expect(inks[0][0]).not.toBe(inks[1][0]);
  expect(inks[0][1]).not.toBe(inks[1][1]);
  expect(await savedRun(page)).toEqual(before);
  if(!isMobile){
    await anchor.focus();
    await page.keyboard.press('ArrowRight');
    const aimed=await page.locator('[data-node]:focus').getAttribute('data-node');
    expect(aimed).toBeTruthy();
    expect(availableNodes(run).some(n=>n.id===aimed)).toBe(false);
    await routeMatches(page,run.map,aimed!);
    await page.keyboard.press('Enter');await page.keyboard.press('Space');
    expect(await savedRun(page)).toEqual(before);
    await page.keyboard.press('Tab');
    expect(await chart.locator('[data-node]:focus').count()).toBe(1);
    await page.keyboard.press('Home');await expect(anchor).toBeFocused();
    await routeMatches(page,run.map,(await anchor.getAttribute('data-node'))!);
    await page.keyboard.press('Enter');
  }else{
    const reachable=chart.locator('button[data-node]:not([data-map-anchor])').first();
    const here=await pointOn(reachable);
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[here]});
    await page.waitForTimeout(600); // A physical long press, past the 420 ms inspection threshold.
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await routeMatches(page,run.map,(await reachable.getAttribute('data-node'))!);
    expect(await savedRun(page)).toEqual(before);
    await reachable.tap();
  }
  await expect(page.locator('[data-screen="map"]')).toHaveCount(0);
  expect((await savedRun(page)).visited).toHaveLength(before.visited.length+1);
});
