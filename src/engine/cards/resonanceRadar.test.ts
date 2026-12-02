import {describe,expect,it} from 'vitest';
import {allCards,cardCatalog} from './catalog';
import {canFuse,fuseCards,imprintCard} from './fusion';
import {matchResonance,resonances} from './resonances';
import {scanResonances} from './resonanceRadar';
import {copyCard} from './types';
import {upgradeCard} from './upgrade';

const material=(id:string)=>copyCard(cardCatalog.get(id)!);
describe('ordered resonance radar',()=>{
  it('finds every one of the 14 real recipes and every eligible order in the full mixed catalog',()=>{
    const deck=[...allCards,material('strike')];
    const scan=scanResonances(deck);
    expect(scan.groups.map(g=>g.resonance)).toEqual(resonances.map(r=>r.id));
    const pairs=new Map(scan.groups.flatMap(g=>g.pairs.map(p=>[p.base+':'+p.catalyst,g.resonance] as const)));
    const expected=new Map<string,string>();
    for(const [i,base] of deck.entries()) for(const [j,catalyst] of deck.entries()){
      if(i===j || !canFuse(base,catalyst)) continue;
      const resonance=matchResonance(base,catalyst);
      if(!resonance) continue;
      const a=scan.representative[i],b=scan.representative[j];
      expected.set(a+':'+(a===b?deck.length-1:b),resonance);
    }
    expect(pairs).toEqual(expected);
    expect(pairs.size).toBe(scan.total);
    expect(scan.groups.every(g=>g.pairs.every(p=>p.base!==p.catalyst))).toBe(true);
    for(const {resonance,pairs:[pair]} of scan.groups)
      expect(fuseCards(deck[pair.base],deck[pair.catalyst]).resonance).toBe(resonance);
  });
  it('preserves order, upgraded/etched outputs, and requires two actual cards for twins',()=>{
    const shove=material('shove'),pull=material('pull'),ward=imprintCard(shove,'RETAIN');
    const deck=[shove,copyCard(shove),pull,upgradeCard(shove),ward];
    const {groups}=scanResonances(deck);
    const pairs=groups.flatMap(g=>g.pairs.map(p=>({...p,id:g.resonance})));
    expect(pairs).toContainEqual({base:0,catalyst:2,id:'shadow-step'});
    expect(pairs).toContainEqual({base:2,catalyst:0,id:'hook-execution'});
    expect(pairs.filter(p=>p.id==='twinned')).toHaveLength(7);
    const group=groups.find(g=>g.resonance==='hook-execution')!;
    expect(group.pairs.map(p=>p.catalyst)).toEqual([0,3,4]);
    expect(new Set(group.pairs.map(p=>fuseCards(deck[p.base],deck[p.catalyst]).id)).size).toBe(3);
    expect(scanResonances([shove]).total).toBe(0);
    expect(scanResonances(Array.from({length:550},()=>copyCard(shove))).groups).toEqual([
      {resonance:'twinned',pairs:[{base:0,catalyst:1}]}]);
  });
  it('filters forbidden materials, supports an empty radar and leaves the run deck unchanged',()=>{
    const pull=material('pull'),shove=material('shove'),fused=fuseCards(pull,shove);
    const deck=[material('scorch'),material('frailty'),fused,{...pull,temporary:true},shove,pull];
    const before=deck.map(copyCard),scan=scanResonances(deck);
    expect(scan.representative).toEqual([-1,-1,-1,-1,4,5]);
    expect(scan.total).toBe(2);
    expect(scanResonances(deck)).toEqual(scan);
    expect(scanResonances([material('guard'),material('study')]).groups).toEqual([]);
    expect(deck).toEqual(before);
  });
});
