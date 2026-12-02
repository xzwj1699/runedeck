import {afterEach,describe,expect,it,vi} from 'vitest';
import {showImpactSkip} from './playbackView';
import {boardScrollDistance,revealBattleBoard} from './battleViewport';

describe('battle presentation viewport',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it.each([[30,340,0,844,0],[-37,267,0,844,-45],[740,1040,0,844,204],[-2300,-1980,0,844,-2308],
    [40,320,50,750,-18],[15,1015,0,500,7],[8,1008,0,500,0]])(
    'aligns arena %d..%d to visual viewport %d..%d using the smallest scroll', (top,bottom,vTop,vBottom,expected)=>{
      expect(boardScrollDistance(top,bottom,vTop,vBottom)).toBe(expected);
    });
  it('adds the terminal skip button without removing the attacker, prior friendly-fire markers, or SVG ray',()=>{
    const rendered=new Set(['data-enemy-sequence','data-beat-source','data-beat-friendly','data-beat-ray']);
    const arena={insertAdjacentHTML:(_where:string,markup:string)=>{if(markup.includes('data-impact-continuation')) rendered.add('data-impact-continuation');}};
    const root={querySelector:(s:string)=>s==='.arena'?arena:rendered.has(s.slice(1,-1))?{}:null,
      querySelectorAll:()=>[...rendered].map(attr=>({remove:()=>rendered.delete(attr),removeAttribute:()=>rendered.delete(attr)}))} as unknown as HTMLElement;
    showImpactSkip(root,'zh');
    expect([...rendered]).toEqual(['data-enemy-sequence','data-beat-source','data-beat-friendly','data-beat-ray','data-impact-continuation']);
  });
  it('moves an offscreen board into view immediately and never displaces a settings dialog',()=>{
    let scroll=439,modal=false;
    const scrollBy=vi.fn((options:ScrollToOptions)=>{scroll+=options.top??0;});
    vi.stubGlobal('window',{get scrollY(){return scroll;},innerHeight:844,scrollBy});
    vi.stubGlobal('document',{hidden:false});
    const arena={getBoundingClientRect:()=>({top:402-scroll,bottom:704-scroll})};
    const root={querySelector:(s:string)=>s==='.arena'?arena:modal?{}:null} as unknown as HTMLElement;
    expect(revealBattleBoard(root)).toBe(-45);
    expect(scrollBy).toHaveBeenCalledWith({top:-45,behavior:'instant'});
    expect(revealBattleBoard(root)).toBe(0);
    modal=true;scroll=439;
    expect(revealBattleBoard(root)).toBe(0);
    expect(scrollBy).toHaveBeenCalledTimes(1);
  });
});
