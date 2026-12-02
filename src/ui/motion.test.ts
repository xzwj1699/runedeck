import { afterEach, describe, expect, it, vi } from 'vitest';
import { vanguardCards } from '../engine/cards/vanguard';
import { playCard } from '../engine/combat/resolver';
import { createCombat } from '../engine/combat/state';
import type { CombatEvent } from '../engine/types';
import { motionCues, playMotion, reduceMotion, type MotionSnapshot } from './motion';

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
    const snapshot: MotionSnapshot = { root:{} as HTMLElement,cells:new Map([[9,{x:50,y:50,width:40,height:40}]]),units:[] };
    expect(() => playMotion(snapshot,[{kind:'phase',to:{x:4,y:1},amount:2}],'zh',manual)).not.toThrow();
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
