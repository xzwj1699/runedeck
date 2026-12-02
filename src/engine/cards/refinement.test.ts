import { describe, expect, it } from 'vitest';
import { previewCardPlay } from '../combat/preview';
import { playCard } from '../combat/resolver';
import { createCombat, getHero } from '../combat/state';
import { cardCatalog } from './catalog';
import { canElevate, canFuse, canImprint, elevateCard, fuseCards, imprintCard } from './fusion';
import { copyCard } from './types';

const card = (id: string) => copyCard(cardCatalog.get(id)!);

describe('fusion refinement and material order', () => {
  it('retains base targeting and range, reverses the two sequences and derives the empty-slot gift from the catalyst', () => {
    const a = card('strike'), b = card('guard');
    const forward = fuseCards(a, b, 'power'), reverse = fuseCards(b, a, 'power');
    expect([forward.targeting, forward.range, reverse.targeting, reverse.range]).toEqual([a.targeting, a.range, b.targeting, b.range]);
    expect([forward.fusedFrom, reverse.fusedFrom]).toEqual([[a.id,b.id],[b.id,a.id]]);
    expect(forward.effects).toMatchObject([{ kind:'DAMAGE', amount:9 },{ kind:'BLOCK', amount:7, targeting:'SELF' }]);
    expect(reverse.effects).toMatchObject([{ kind:'BLOCK', amount:9 },{ kind:'DAMAGE', amount:7, targeting:'ANY_ENEMY' }]);
    expect([forward.sigils, reverse.sigils]).toEqual([['RETAIN'],['PIERCE']]);
    expect([forward.resonance,reverse.resonance]).toEqual(['aegis-edge','aegis-edge']);
    expect(forward.id).not.toEqual(reverse.id);
    expect([a.effects[0].amount,b.effects[0].amount]).toEqual([7,7]);
  });

  it('previews the two distinct permanent variants and only changes one strength value or the printed cost', () => {
    const base = card('strike'), catalyst = card('sweep');
    const raw = fuseCards(base,catalyst);
    const cheap = fuseCards(base,catalyst,'discount'), strong = fuseCards(base,catalyst,'power');
    expect([raw.refinement,cheap.refinement,strong.refinement]).toEqual([undefined,'discount','power']);
    expect([raw.cost,cheap.cost,strong.cost]).toEqual([1,0,1]);
    expect(new Set([raw.id,cheap.id,strong.id]).size).toBe(3);
    expect(cheap.effects).toEqual(raw.effects);
    expect(strong.effects.map(s=>s.amount)).toEqual([9,6]);
    expect(fuseCards(card('pommel'),card('scribe'),'discount').cost).toBe(0);
    for (const fused of [cheap,strong]) {
      const s=createCombat(9,{ deck:[fused] }), enemy=s.units[1];
      enemy.pos = { x:2,y:1 };
      const forecast=previewCardPlay(s,0,enemy.pos)!;
      expect(forecast.energyDelta).toBe(fused.cost === 0 ? 0 : -fused.cost);
      const before=s.log.length;
      expect(playCard(s,0,enemy.pos)).toBe(true);
      expect(s.log.slice(before)).toEqual(forecast.events);
    }
  });

  it('allows utility hybrids to gain a block effect without changing movement, draw or energy counts', () => {
    const a=card('study'), b=card('measured-breath');
    const fused=fuseCards(a,b,'power');
    expect(fused.effects).toMatchObject([{kind:'DRAW',amount:2},{kind:'GAIN_ENERGY',amount:1},{kind:'BLOCK',amount:2}]);
    const s=createCombat(15,{deck:[fused]});
    expect(playCard(s,0,getHero(s).pos)).toBe(true);
    expect(getHero(s).block).toBe(2);
  });

  it('scales same-template twins once, retains the base cost, and upgrades from the exact underlying amount', () => {
    const base=card('strike'), other={...card('strike'),cost:3};
    const fused=fuseCards(base,other);
    expect(fused).toMatchObject({resonance:'twinned',cost:1,effects:[{kind:'DAMAGE',amount:11,resonanceBase:7}]});
    const s=createCombat(7,{deck:[fused]});
    s.units[1].pos = {x:2,y:1};
    const p=previewCardPlay(s,0,s.units[1].pos)!;
    expect(p.events.filter(e=>e.kind==='damage' && e.unitId===s.units[1].id).map(e=>e.amount)).toEqual([11]);
    expect(playCard(s,0,s.units[1].pos)).toBe(true);
    const myth=elevateCard(fused);
    expect(myth.effects).toMatchObject([{kind:'DAMAGE',amount:14,resonanceBase:7}]);
    const refined=fuseCards(base,other,'power');
    expect(refined.effects).toMatchObject([{amount:14,resonanceBase:9}]);
    expect(elevateCard(refined).effects).toMatchObject([{amount:18,resonanceBase:9}]);
    expect(fused.effects[0].amount).toBe(11);
  });

  it('gives expensive distinct materials Colossus and preserves both ordinary sigils for its built-in echo', () => {
    const a=card('breaker'), b=card('stone-oath');
    a.sigils=['SPLASH']; b.sigils=['LEECH'];
    const hybrid=fuseCards(a,b);
    expect(hybrid).toMatchObject({ resonance:'colossus',cost:3,sigils:['SPLASH','LEECH'] });
    expect(elevateCard(hybrid).resonance).toBe('colossus');
  });

  it('recovers known legacy recipes on elevation and gives unmatched hybrids a real defensive bonus', () => {
    const restored=fuseCards(card('strike'),card('guard'));
    delete restored.resonance;
    expect(elevateCard(restored).resonance).toBe('aegis-edge');
    const legacy = fuseCards(card('strike'),card('strike'));
    delete legacy.resonance;
    legacy.effects = [{kind:'DAMAGE',amount:7},{kind:'DAMAGE',targeting:'ANY_ENEMY',amount:7},{kind:'BLOCK',amount:3}];
    expect(elevateCard(legacy).effects).toMatchObject([{kind:'DAMAGE',amount:14},{kind:'BLOCK',amount:3}]);
    const unmatched=fuseCards(card('guard'),card('measured-breath'));
    const mythic=elevateCard(unmatched);
    expect([mythic.resonance,mythic.mythic]).toEqual([undefined,true]);
    const s=createCombat(11,{deck:[mythic]});
    expect(playCard(s,0,getHero(s).pos)).toBe(true);
    expect(getHero(s).block).toBe(9);
  });

  it('gives a permanent mythic a third distinct slot and blocks temporary objects from every forge operation', () => {
    const ordinary=imprintCard(fuseCards(card('strike'),card('guard')),'SWIFT');
    expect(canImprint(ordinary,'CHILL')).toBe(false);
    const mythic=imprintCard(elevateCard(ordinary),'CHILL');
    expect(mythic.sigils).toEqual(['RETAIN','SWIFT','CHILL']);
    expect(canImprint(mythic,'CHILL')).toBe(false);
    expect(canImprint(mythic,'ECHO')).toBe(false);
    expect(canElevate(mythic)).toBe(false);
    expect(canFuse(mythic,card('strike'))).toBe(false);
    const temp={...ordinary,temporary:true};
    expect(canElevate(temp)).toBe(false);
    expect(canImprint({...temp,sigils:[]},'ECHO')).toBe(false);
    expect(canFuse({...card('study'),temporary:true},card('study'))).toBe(false);
    expect(()=>elevateCard(temp)).toThrow(RangeError);
    expect(ordinary.sigils).toHaveLength(2);
  });
});
