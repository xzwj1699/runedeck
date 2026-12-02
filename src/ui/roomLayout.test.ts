import { describe,expect,it } from 'vitest';
import { createRun } from '../engine/run/runState';
import { generateShop } from '../engine/run/shop';
import { PRNG } from '../engine/prng';
import { defaultChoice,forgeView } from './forgeView';
import { roomView } from './shopEventView';

describe('shop, reward and forge actions across room layouts',()=>{
  it.each(['zh','en'] as const)('keeps each real offer, service and reward reachable once in %s',lang=>{
    const run=createRun(42),view=()=>roomView(run,lang,defaultChoice());
    run.phase='shop';run.shop=generateShop(new PRNG(6),run.hero,run.relics);
    const shop=view();
    expect(shop).toContain('data-room-layout="shop"');
    for(const {id,kind} of run.shop.offers){
      expect(shop.split('data-buy="'+id+'"')).toHaveLength(2);
      if(kind==='imprint'||kind==='remove') expect(shop.split('data-service="'+id+'"')).toHaveLength(2);
    }
    run.phase='reward';run.reward={cards:run.deck.slice(0,3),gold:24,charm:'aegis-stone'};
    const reward=view(),extras=reward.slice(reward.indexOf('class="loot-extras"'),reward.indexOf('class="room-options"'));
    expect(extras).toContain('24');expect(extras).toContain('data-claim-charm');
    for(const i of ['0','1','2','skip']) expect(reward.split('data-reward="'+i+'"')).toHaveLength(2);
  });

  it.each(['zh','en'] as const)('places the forge confirmation after both focusable reading regions in %s',lang=>{
    const run=createRun(14),view=forgeView(run.deck,defaultChoice(),lang,'OK');
    const fields=['class="forge-controls"','class="forge-review" tabindex="0"','data-forge-order="current"',
      'data-forge-order="reverse"','class="forge-result"','class="forge-preview ','data-forge-result','data-forge-confirm'];
    const positions=fields.map(f=>view.indexOf(f));
    expect(Math.min(...positions)).toBeGreaterThanOrEqual(0);
    expect(positions).toEqual([...positions].sort((a,b)=>a-b));
    expect(view).toMatch(/class="forge-preview [^"]*" tabindex="0" aria-label="[^"]+"/);
    expect(view.split('data-forge-confirm')).toHaveLength(2);
  });
});
