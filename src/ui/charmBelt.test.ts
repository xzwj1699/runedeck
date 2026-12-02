import {describe,expect,it} from 'vitest';
import {charmCatalog,charms} from '../engine/charms/catalog';
import {charmTargets,previewCharmUse,useCharm} from '../engine/charms/actions';
import {createCombat,getHero} from '../engine/combat/state';
import {createRun,claimRewardCharm,discardRunCharm} from '../engine/run/runState';
import {defaultChoice} from './forgeView';
import {roomView} from './shopEventView';
import {runBar} from './mapView';
import {charmArt,beltView} from './charmBelt';
import {previewView} from './previewView';

describe('charm inventory surfaces',()=>{
  it('renders every stone with its own local geometry and rule; three or five actual slots across both languages',()=>{
    const art=charms.map(stone=>[...charmArt(stone.id).matchAll(/ d="([^"]+)"/g)].map(m=>m[1]).join(''));
    expect(new Set(art).size).toBe(20);
    for(const lang of ['zh','en'] as const) for(const stone of charms){
      const html=beltView([stone.id],[],lang,true);
      expect(html).toContain(stone.name[lang]);expect(html).toContain(stone.description[lang]);
      expect(html.match(/data-charm-slot=/g)).toHaveLength(3);
      expect(html).toContain('data-charm-discard="0"');
    }
    expect(beltView(undefined,['wide-belt'],'zh',true).match(/ disabled/g)).toHaveLength(5);
    expect(charmArt('echo-stone')).not.toMatch(/href=|<image|data:image/);
  });
  it('keeps a full reward visible while the player discards, claims once and retains the original card choice',()=>{
    const run=createRun(97);
    run.phase='reward';run.reward={cards:[],gold:15,charm:'echo-stone'};
    run.belt=['fire-flask','stride-stone','spike-stone'];
    expect(runBar(run,'zh')).toContain('data-belt-full');
    expect(roomView(run,'zh',defaultChoice())).toMatch(/data-claim-charm disabled/);
    expect(discardRunCharm(run,1)).toBe(true);
    expect(roomView(run,'en',defaultChoice())).toContain(charmCatalog.get('echo-stone')!.name.en);
    expect(claimRewardCharm(run)).toBe(true);
    const html=roomView(run,'zh',defaultChoice());
    expect(html).not.toContain('data-claim-charm');
    expect(html).toContain('data-reward="skip"');
  });
  it('uses real price, capacity and sold state for shop buttons and gives event choices their actual stone rule',()=>{
    const run=createRun(111);run.gold=50;run.phase='shop';run.shop={offers:[{id:'charm',kind:'charm',charm:'echo-stone',price:40,sold:false}]};
    run.belt=['tidal-stone','blink-stone','hook-stone'];
    expect(roomView(run,'zh',defaultChoice())).toContain('data-buy-charm="echo-stone" disabled');
    expect(discardRunCharm(run,0)).toBe(true);
    const html=roomView(run,'en',defaultChoice());
    expect(html).toContain('Buy · ◈ 40');expect(html).not.toContain('data-buy-charm="echo-stone" disabled');
    run.phase='event';run.eventId='garden';
    expect(roomView(run,'en',defaultChoice())).toContain(charmCatalog.get('healing-dew')!.description.en);
  });
});
describe('visible charm outcomes',()=>{
  it.each(['forge-stone','insight-stone','echo-stone','afterimage-stone','energy-stone','aegis-stone'] as const)('explains the specific hand, status, board or resource change from %s',id=>{
    const state=createCombat(29);state.belt=[id];const pos=charmTargets(state,0)[0];
    const forecast=previewCharmUse(state,0,pos)!;
    const summary=previewView(state,forecast,'zh').summary;
    expect(useCharm(state,0,pos)).toBe(true);
    if(id==='forge-stone'){
      expect(forecast.upgradedCards).toHaveLength(2);
      for(const card of state.hand.filter(c=>c.upgraded)) expect(summary).toContain('本战升级 '+card.name.zh);
    }else if(id==='insight-stone'){
      for(const c of forecast.drawnCards!) expect(summary).toContain(c.name.zh);
      expect(summary).toContain('抽到 ');
    }else if(id==='echo-stone')expect(summary).toContain('下一张牌重复结算');
    else if(id==='afterimage-stone')expect(summary).toContain('剩余残影');
    else if(id==='energy-stone')expect(summary).toContain('→'+state.energy);
    else expect(summary).toContain('格挡 0→'+getHero(state).block);
  });
});
