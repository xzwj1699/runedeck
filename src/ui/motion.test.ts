import { afterEach, describe, expect, it, vi } from 'vitest';
import { vanguardCards } from '../engine/cards/vanguard';
import { playCard } from '../engine/combat/resolver';
import { createCombat } from '../engine/combat/state';
import type { CombatEvent } from '../engine/types';
import { cancelMotion, captureMotion, motionCues, playMotion, reduceMotion, type MotionSnapshot } from './motion';

describe('combat motion', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([[false,false,false],[true,false,true],[false,true,true],[true,true,true]])(
    'honors manual %s and system %s motion preferences', (manual,system,expected) => {
      expect(reduceMotion(manual,system)).toBe(expected);
      const events: CombatEvent[] = [{kind:'collision',to:{x:4,y:1},detail:'wall'}];
      expect(motionCues(events,[],reduceMotion(manual,system))).toHaveLength(expected ? 0 : 1);
    });

  it.each([[true,false],[false,true]])('creates no motion layer or animation under reduced motion', (manual,system) => {
    vi.stubGlobal('window',{matchMedia:() => ({ matches:system })});
    const snapshot: MotionSnapshot = { root:{} as HTMLElement,units:[] };
    const paint=vi.fn();
    expect(() => playMotion(snapshot,[{kind:'phase',to:{x:4,y:1},amount:2}],'zh',manual,'final',paint)).not.toThrow();
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it('paints a committed board exactly once even when the operation supplies no visual cues',()=>{
    vi.stubGlobal('window',{matchMedia:()=>({matches:false})});
    const paint=vi.fn();
    playMotion({root:{} as HTMLElement,units:[]},[],'zh',false,'final',paint);
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it.each([false,true])('positions reflowed damage in the active surface (replay dialog: %s)',inDialog=>{
    let top=200;
    const dialog={append:vi.fn()},body={append:vi.fn()};
    const cell={dataset:{cell:'9'},getBoundingClientRect:()=>({left:20,top,width:50,height:40})};
    const root={querySelectorAll:()=>[cell],querySelector:()=>null,closest:()=>inDialog?dialog:null} as unknown as HTMLElement;
    const snapshot=captureMotion(root,createCombat());
    const regions:{style:Record<string,string>; className:string}[]=[];
    vi.stubGlobal('document',{body,createElement:()=>{
      const el={append:vi.fn(),remove:vi.fn(),setAttribute:vi.fn(),style:{},className:''};
      regions.push(el);
      return el;
    }});
    vi.stubGlobal('window',{matchMedia:()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}),
      addEventListener:vi.fn(),removeEventListener:vi.fn(),setTimeout:()=>1,clearTimeout:vi.fn()});
    try{
      playMotion(snapshot,[{kind:'damage',to:{x:4,y:1},amount:14}],'en',false,'final',()=>{top=60;});
      const number=regions.find(el=>el.className.includes('motion-damage'));
      expect(number?.style.top).toBe('72px');
      expect((inDialog?dialog:body).append).toHaveBeenCalledTimes(1);
      expect((inDialog?body:dialog).append).not.toHaveBeenCalled();
    }finally{cancelMotion();}
  });

  it('uses exact event squares and HP arithmetic when a card causes a push and a wall impact', () => {
    const state = createCombat(1,{deck:[vanguardCards.find(c=>c.id==='shove')!]});
    state.units[0].pos = {x:2,y:1};
    const old = state.units.map(unit => ({...unit,pos:{...unit.pos}}));
    const start = state.log.length;
    expect(playCard(state,0,state.units[1].pos)).toBe(true);
    const sequence = motionCues(state.log.slice(start),old,false);
    expect(sequence.map(c=>c.kind)).toEqual(['launch','damage','move','impact','damage']);
    expect(sequence.filter(c=>c.kind==='damage').map(c=>[c.amount,c.pos])).toEqual([
      [4,{x:3,y:1}], [4,{x:4,y:1}],
    ]);
    expect(sequence.find(c=>c.kind==='impact')?.detail).toBe('wall');
  });

  it('preserves rebound paths and positions later block, reaction and phase callouts on the proper piece', () => {
    const s = createCombat();
    const events: CombatEvent[] = [
      {kind:'move',unitId:'raider',from:{x:3,y:1},to:{x:4,y:1}},
      {kind:'move',unitId:'raider',from:{x:4,y:1},to:{x:3,y:1},detail:'bounce'},
      {kind:'block',unitId:'raider',amount:8},
      {kind:'reaction',detail:'MELT',to:{x:3,y:1}},
      {kind:'phase',unitId:'raider',amount:2},
    ];
    const cues = motionCues(events,s.units,false);
    expect(cues.map(c=>c.kind)).toEqual(['move','move','block','burst','phase']);
    expect(cues[1].from).toEqual(cues[0].pos);
    expect(cues[2].pos).toEqual(cues[1].pos);
    expect(cues[2].amount).toBe(8);
    expect(cues[3].detail).toBe('MELT');
    expect(cues[4].pos).toEqual(cues[1].pos);
  });

  it('locates damage to a freshly summoned unit from its summon event', () => {
    const events: CombatEvent[] = [{kind:'summon',unitId:'core-5',to:{x:2,y:2}},
      {kind:'damage',unitId:'core-5',amount:5}];
    expect(motionCues(events,[],false)).toEqual([{kind:'damage',id:'core-5',amount:5,pos:{x:2,y:2},detail:undefined}]);
  });
});
