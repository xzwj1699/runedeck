import { describe, expect, it } from 'vitest';
import { createRun, availableNodes, enterRoom } from '../engine/run/runState';
import { canChooseEvent, eventCatalog } from '../engine/run/events';
import { generateShop, purchase } from '../engine/run/shop';
import { PRNG } from '../engine/prng';
import { defaultChoice } from './forgeView';
import { mapView, runBar } from './mapView';
import { roomView } from './shopEventView';
import { titleView } from './titleView';

describe('expedition room views', () => {
  it('exposes a resume control only when there is a valid save and shows all real map routes', () => {
    expect(titleView('zh',true)).toContain('data-continue');
    expect(titleView('en',false)).not.toContain('data-continue');
    const run = createRun(230);
    const chart = mapView(run,'en');
    expect(chart.match(/<line /g)?.length).toBe(run.map.reduce((n,node)=>n+node.next.length,0));
    const active = availableNodes(run);
    expect(chart.split('<button data-node=').slice(1).filter(s=>!s.split('aria-label=')[0].includes('disabled')).length).toBe(active.length);
    expect(runBar(run,'zh')).toContain('玄铁护腕');
  });

  it('labels offers with their actual price and marks purchased stock as sold', () => {
    const run = createRun(62);
    run.phase='shop';run.shop=generateShop(new PRNG(62),run.hero,run.relics);
    const offer=run.shop.offers[0];
    expect(roomView(run,'zh',defaultChoice())).toContain('◈ '+offer.price);
    expect(purchase(run,offer.id)).toBe(true);
    expect(roomView(run,'en',defaultChoice())).toContain('data-buy="'+offer.id+'" disabled>Sold');
  });

  it('renders the available event choices with their cost and legal state', () => {
    const run=createRun(43);
    run.nodeId=run.map.find(n=>n.row===0)!.id;
    const node=availableNodes(run).find(n=>n.type==='event')!;
    expect(enterRoom(run,node.id)).toBe(true);
    const event=eventCatalog.get(run.eventId!)!;
    for(const lang of ['zh','en'] as const){
      const html=roomView(run,lang,defaultChoice());
      for(const [i,choice] of event.choices.entries()){
        expect(html).toContain(choice.label[lang]);
        expect(html).toContain('data-event="'+i+'" '+(canChooseEvent(run,event.id,i)?'':'disabled')+'>');
      }
    }
  });
});
