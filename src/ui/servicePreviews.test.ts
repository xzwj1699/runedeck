import {describe,expect,it} from 'vitest';
import {cardCatalog} from '../engine/cards/catalog';
import {elevateCard,fuseCards,imprintCard} from '../engine/cards/fusion';
import {sigils} from '../engine/cards/sigils';
import {copyCard} from '../engine/cards/types';
import {upgradeCard} from '../engine/cards/upgrade';
import {createRun,upgrade} from '../engine/run/runState';
import {purchase} from '../engine/run/shop';
import {cardRulesText} from './cardRules';
import {servicePicker,servicePreview} from './servicePreviews';
import {roomView} from './shopEventView';
import {defaultChoice} from './forgeView';

const get=(id:string)=>copyCard(cardCatalog.get(id)!);
const hybrid=()=>fuseCards(get('shove'),get('strike'),'power');

describe.each(['zh','en'] as const)('real service projections in %s',lang=>{
  it('compares a permanent cost reduction and a zero-cost card gaining Block to the real camp action',()=>{
    for(const card of [hybrid(),get('dash'),{...get('strike'),cost:1,xCost:true}]){
      const run=createRun(62);
      run.phase='campfire';run.deck=[card];
      const before=JSON.stringify(run.deck),html=servicePreview(run,0,{kind:'upgrade'},lang);
      expect(html).toContain(cardRulesText(card,lang));
      expect(JSON.stringify(run.deck)).toBe(before);
      expect(html).toContain(upgradeCard(card).name[lang]);
      expect(upgrade(run,0)).toBe(true);
      const after=run.deck[0];
      if(card.cost===0){
        expect(html).toContain(lang==='zh'?'获得 3 格挡':'gain 3 Block');
        expect(after.effects.at(-1)).toEqual({kind:'BLOCK',amount:3});
      }else{
        expect(html).toContain(card.xCost?'X≥1 → X':card.cost+' → '+after.cost);
        expect(after.cost).toBe(card.cost-1);
      }
    }
  });
  it('uses the purchased imprint including new push reach and the third mythic slot',()=>{
    const run=createRun(62);run.phase='shop';run.shop={offers:[{id:'imprint',kind:'imprint',sigil:'FORCE',price:32,sold:false}]};
    const card=imprintCard(elevateCard(hybrid()),'RETAIN');run.deck=[get('shove'),card];
    const html=servicePreview(run,1,{kind:'imprint',sigil:'FORCE'},lang);
    expect(html).toContain('2/3 → 3/3');expect(html).toContain(sigils.FORCE.description[lang]);
    expect(html).toContain(cardRulesText(card,lang));expect(card.sigils).toHaveLength(2);
    expect(purchase(run,'imprint',1)).toBe(true);
    expect(html).toContain(cardRulesText(run.deck[1],lang));
    expect(run.deck[1].sigils).toEqual([...card.sigils,'FORCE']);
    expect(run.deck[0].sigils).toEqual([]);
  });
  it('identifies the selected permanent card and matches the deck left after its removal',()=>{
    const run=createRun(62),card=hybrid();
    run.phase='shop';run.shop={offers:[{id:'remove',kind:'remove',price:28,sold:false}]};run.deck=[get('guard'),card,get('guard')];
    const html=servicePreview(run,1,{kind:'remove'},lang);
    expect(html).toContain(card.name[lang]);expect(html).toContain(cardRulesText(card,lang));expect(html).toContain('3 → 2');
    expect(purchase(run,'remove',1)).toBe(true);expect(run.deck.map(c=>c.id)).toEqual(['guard','guard']);
  });
  it('explains unavailable selections, disables empty services and never projects a forbidden result',()=>{
    const run=createRun(62);run.phase='shop';run.shop={offers:[{id:'remove',kind:'remove',price:15,sold:false}]};
    const full=imprintCard(hybrid(),'RETAIN');run.deck=[full];
    const blocked=[
      servicePreview(run,0,{kind:'imprint',sigil:'FORCE'},lang),servicePreview(run,0,{kind:'imprint',sigil:'RETAIN'},lang),
      servicePreview(run,0,{kind:'remove'},lang)];
    expect(blocked).toEqual(expect.arrayContaining((lang==='zh'?['印记槽已满','已有这枚印记','牌组至少保留一张牌']:['All sigil slots','already present','at least one card'])
      .map(reason=>expect.stringContaining(reason))));
    expect(roomView(run,lang,defaultChoice())).toContain('data-buy="remove" disabled');
    run.deck=[upgradeCard(full)];
    expect(servicePicker(run,{kind:'upgrade'},'upgrade',lang)).toContain('aria-controls="service-preview-upgrade" disabled');
    expect(servicePreview(run,0,{kind:'upgrade'},lang)).toContain('<p data-service-change>'+
      (lang==='zh'?'这张牌无法升级。':'This card cannot be upgraded.')+'</p>');
    run.deck=[];
    expect(servicePreview(run,0,{kind:'remove'},lang)).toBe(lang==='zh'?'没有可选卡牌。':'No cards to select.');
  });
});
