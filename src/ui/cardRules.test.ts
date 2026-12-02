import { describe,expect,it } from 'vitest';
import { allCards,cardCatalog } from '../engine/cards/catalog';
import { canFuse,elevateCard,fuseCards,imprintCard } from '../engine/cards/fusion';
import { sigilIds } from '../engine/cards/sigils';
import type { Card,EffectStep } from '../engine/cards/types';
import { upgradeCard } from '../engine/cards/upgrade';
import { previewCardPlay } from '../engine/combat/preview';
import { playCard } from '../engine/combat/resolver';
import { createCombat } from '../engine/combat/state';
import { createProfile } from '../engine/meta/profile';
import { availableNodes,createRun,enterRoom } from '../engine/run/runState';
import { importRun,shareRun } from '../engine/run/serialization';
import { activeResonance,cardRulesText,effectText,sigilHint,tacticalSummary } from './cardRules';
import { defaultChoice,forgeView } from './forgeView';
import { handView } from './handView';
import { cardBody,resonanceHall } from './resonanceView';

const get=(id:string)=>cardCatalog.get(id)!;
const strike=get('strike'),shove=get('shove');
const zh=(c:Card)=>cardRulesText(c,'zh');
const comparison=(base:Card,catalyst:Card)=>forgeView([base,catalyst],defaultChoice(),'zh','确认');

describe('forge wording derived from the physical card',()=>{
  it('uses both actual refinements, both material orders and explicit sigil explanations on the same melee range',()=>{
    const forward=fuseCards(shove,strike,'power'),reverse=fuseCards(strike,shove,'power');
    expect(zh(forward)).toBe('造成 6 点穿甲伤害 → 向外推 2 格 → 若有合法副目标，造成 7 点穿甲伤害。');
    expect(zh(reverse)).toBe('造成 9 点伤害 → 若有合法副目标，造成 4 点伤害 → 向外推 3 格。');
    const [left,right]=comparison(shove,strike).split('data-forge-order="reverse"');
    expect(left).toContain('两种顺序瞄准相同');
    expect(left).toContain('穿甲（无视格挡）');
    expect(left).toContain(tacticalSummary(forward,'zh'));
    expect(right).toContain('重推（击退 +1 格）');
    expect(right).toContain(tacticalSummary(reverse,'zh'));
    expect(zh(fuseCards(shove,strike,'discount'))).toContain('4 点穿甲伤害');
    expect(zh(fuseCards(strike,shove,'discount'))).toContain('7 点伤害');
    expect(cardRulesText(reverse,'en')).toContain('push 3 tiles away');
    expect(comparison(strike,strike)).toContain('两种顺序得到同一张成品。');
    for(const id of sigilIds) for(const lang of ['zh','en'] as const) expect(sigilHint(id,lang)).toMatch(/[(（].+[)）]$/);
  });

  it.each(['zh','en'] as const)('compares the complete final text separately from the first step in %s',lang=>{
    const base={...shove,sigils:['FORCE'] as Card['sigils']};
    const pull={...base,id:'test-pull',effects:[{kind:'DAMAGE',amount:4},{kind:'PULL',amount:1}] as EffectStep[]};
    const same={...base,id:'test-other-print',name:{zh:'异名推牌',en:'Another shove'}};
    for(const [other,different] of [[pull,true],[same,false],[base,false]] as const) {
      const html=forgeView([base,other],defaultChoice(),lang,'OK');
      const facts=[...html.matchAll(/<dd data-forge-fact="final"( data-different)?>([^<]+)<\/dd>/g)];
      const cards=[fuseCards(base,other,'power'),fuseCards(other,base,'power')];
      expect(facts.map(f=>f[2])).toEqual(cards.map(c=>cardRulesText(c,lang)));
      expect(facts.map(f=>Boolean(f[1]))).toEqual([different,different]);
      expect(html).not.toContain('data-forge-fact="first" data-different');
      if(different)expect(tacticalSummary(cards[0],lang)).not.toContain(effectText(cards[0],cards[0].effects[0],lang));
    }
  });

  it.each([false,true])('proves the tactical distinction through actual hits, target reacquisition, armor and wall impact, reverse=%s',reverse=>{
    const product=reverse?fuseCards(strike,shove,'power'):fuseCards(shove,strike,'power');
    const state=createCombat(1,{deck:[product]});
    const foe=state.units[1],flank=state.units[2];
    foe.pos={x:2,y:1};foe.hp=foe.maxHp=50;foe.block=8;
    flank.pos={x:1,y:0};flank.hp=flank.maxHp=50;flank.block=8;
    const forecast=previewCardPlay(state,0,foe.pos)!;
    const before=state.log.length;
    expect(playCard(state,0,foe.pos)).toBe(true);
    expect(state.log.slice(before)).toEqual(forecast.events);
    expect(foe.pos).toEqual({x:4,y:1});
    if(reverse) {
      expect(foe.hp).toBe(50-(9+4+4-8));
      expect(foe.block).toBe(0);
      expect(flank.hp).toBe(50);
      expect(forecast.events.find(e=>e.kind==='collision')?.detail).toBe('wall');
    } else {
      expect([foe.hp,foe.block,flank.hp,flank.block]).toEqual([44,8,43,8]);
      expect(forecast.events.some(e=>e.kind==='collision')).toBe(false);
    }
  });

  it('reads legacy RD1 and hall cards from saved effects, including a later campfire upgrade and post-fusion imprint',()=>{
    const old=imprintCard(upgradeCard(fuseCards(strike,shove,'discount')),'SWIFT');
    old.description={zh:'旧牌面：向外推 999 格。',en:'Stale card: push 999 tiles.'};
    const run=createRun(17);
    run.deck=[old];enterRoom(run,availableNodes(run)[0].id);
    const restored=importRun(shareRun(run))!;
    const profile=createProfile();
    profile.mythicHall=[elevateCard(restored.deck[0])];
    for(const lang of ['en','zh'] as const) {
      const card=restored.deck[0],html=[cardBody(card,lang),handView(restored.combat!.hand,3,lang),resonanceHall(profile,lang)];
      for(const view of html) {
        expect(view).not.toContain('999');
        expect(view).toContain(lang==='en'?'push 3 tiles':'向外推 3 格');
        expect(view).toContain(lang==='en'?'gain 3 Block':'获得 3 格挡');
      }
    }
    expect(restored.deck[0].description).toEqual(old.description);
  });

  it('prints current mythic push reach, the single Twinned sequence and the fallback Force push',()=>{
    const ice=allCards.find(c=>c.effects.some(e=>e.tile==='FROST') && canFuse(shove,c))!;
    const glacier=elevateCard(imprintCard(fuseCards(shove,ice,'power'),'FORCE'));
    expect(glacier.resonance).toBe('frost-ram');
    expect(zh(glacier)).toContain('向外推 4 格');
    expect(activeResonance(glacier)?.zh).toContain('2 层冰缓');
    const twin=elevateCard(fuseCards(strike,strike,'power'));
    expect(zh(twin)).toBe('造成 18 点穿甲伤害。');
    const engraved=imprintCard(strike,'FORCE');
    expect(zh(engraved)).toContain('若主目标为其他单位，向外推 1 格');
    expect(zh(imprintCard(get('guard'),'FORCE'))).not.toContain('向外推');
  });

  it('prints Splash after refinement and separates once-per-turn Echo from an unconditional second hit',()=>{
    const original=get('iron-wheel'),product=fuseCards(original,get('study'),'power');
    const rendered=zh(product);
    expect(rendered).toContain('11 点伤害（邻敌溅射，牌面 5 点）');
    const echo=imprintCard(product,'ECHO');
    expect(zh(echo)).toContain('若为本回合首次回响，再结算一次，攻击与格挡取 60%');
    expect(cardRulesText(echo,'en')).toContain('on the first Echo this turn');
  });

  it('retains per-Energy formulas, shield and charge conditions, multiple hits, shape and true construct starting HP',()=>{
    const heavy=fuseCards(get('white-crest'),get('slam'),'power');
    expect(zh(heavy)).toContain('7 点穿甲伤害');
    expect(zh(heavy)).toContain('5 点穿甲伤害');
    expect(zh(heavy)).toContain('当前格挡 + 3');
    const test=(e:EffectStep)=>effectText(heavy,e,'zh');
    expect(test({kind:'SUMMON',construct:'turret',amount:2})).toBe('召唤 14 生命的符文炮台');
    expect(test({kind:'DETONATE_CONSTRUCTS',amount:5})).toContain('每层过载 +2，爆裂核心额外 +6');
    expect(test({kind:'DAMAGE',amount:7,perEnergy:true})).toContain('7 × X');
    expect(test({kind:'SET_TILE',tile:'FROST',amount:0,shape:'cross'})).toContain('目标格及正交邻格');
    expect(test({kind:'ROW_DAMAGE',range:'AROUND_HERO',amount:4})).toContain('正交邻格的敌人');
  });
});
