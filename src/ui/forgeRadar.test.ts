import {describe,expect,it} from 'vitest';
import {allCards,cardCatalog} from '../engine/cards/catalog';
import {resonanceCatalog} from '../engine/cards/resonances';
import {copyCard} from '../engine/cards/types';
import {defaultChoice,forgeView,pickRadarPair} from './forgeView';

const card=(id:string)=>copyCard(cardCatalog.get(id)!);
describe('compact forge radar workbench',()=>{
  it.each(['zh','en'] as const)('annotates only legal catalyst options, including direction and resonance name (%s)',lang=>{
    const deck=[card('pull'),card('shove'),{...card('shove'),temporary:true}];
    const choice=pickRadarPair(deck,defaultChoice(),'1:0');
    expect(choice).toMatchObject({base:1,catalyst:0,refinement:'power'});
    const options=forgeView(deck,choice,lang,'OK').match(/data-forge-input="catalyst">([^]*?)<\/select>/)![1];
    expect(options).toContain('✨ '+resonanceCatalog['shadow-step'].name[lang]);
    expect(options.match(/✨/g)).toHaveLength(1);
    expect(forgeView(deck,pickRadarPair(deck,choice,'0:1'),lang,'OK')).toContain('✨ '+resonanceCatalog['hook-execution'].name[lang]);
  });
  it('caps rendered pair buttons and categories even with all schools, and allows every recipe page to select a real pair',()=>{
    const deck=[...allCards,card('shove')],choice=defaultChoice();
    const view=forgeView(deck,choice,'zh','OK');
    expect(view.match(/data-radar-kind=/g)).toHaveLength(14);
    expect(view.match(/class="radar-pair"/g)!.length).toBeLessThanOrEqual(3);
    const first=view.match(/data-radar-kind="flow" data-radar-pick="([^"]+)"/)![1];
    const flow=pickRadarPair(deck,choice,first),next=forgeView(deck,flow,'en','OK').match(/data-radar-page="›" data-radar-pick="([^"]+)"/)![1];
    expect(pickRadarPair(deck,flow,next)).not.toEqual(flow);
    expect(forgeView(deck,pickRadarPair(deck,flow,next),'en','OK')).toMatch(/<small>2\/\d+<\/small>/);
    const empty=forgeView([card('guard'),card('study')],defaultChoice(),'en','OK');
    expect(empty).toContain('No resonance can be forged');
    expect(empty).not.toContain('data-radar-pick');
  });
  it('rejects stale or ineligible coordinates and keeps imprint, mythic and spent actions intact',()=>{
    const cards=[card('pull'),card('shove')],choice=defaultChoice();
    for(const invalid of ['1:1','2:0','0:bad','-1:0','0:1.0','0:1:2','__proto__'])
      expect(pickRadarPair(cards,choice,invalid)).toBe(choice);
    expect(pickRadarPair([cards[0],{...cards[1],temporary:true}],choice,'0:1')).toBe(choice);
    for(const mode of ['imprint','mythic'] as const){
      const other={...choice,mode};expect(pickRadarPair(cards,other,'1:0')).toBe(other);
      expect(forgeView(cards,other,'zh','OK')).not.toContain('data-forge-radar');
    }
    expect(forgeView(cards,choice,'zh','OK',{fuse:false,imprint:true})).not.toContain('data-forge-radar');
  });
});
