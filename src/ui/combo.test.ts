import {describe,expect,it} from 'vitest';
import type {CombatEvent} from '../engine/types';
import {comboChord} from '../audio/sfx';
import {comboBeats} from './combo';

describe('committed tactical chains',()=>{
  const log:CombatEvent[]=[{kind:'turn',amount:1},{kind:'backstab'},{kind:'damage',amount:5},
    {kind:'collision',detail:'wall'},{kind:'afterimage',detail:'miss'},{kind:'afterimage',detail:'strike'},
    {kind:'reaction',detail:'MELT'},{kind:'resonance'},{kind:'boss',detail:'shell-break'},{kind:'boss',detail:'rift-shift'}];
  it('counts each real trigger, continues after reload and ignores ordinary damage or misses',()=>{
    expect(comboBeats(log,log.length)).toEqual([1,2,3,4,5,6]);
    expect(comboBeats(log,4)).toEqual([4,5,6]);
    expect(comboBeats(log,0)).toEqual([]);
    expect(comboBeats([...log,{kind:'turn'},{kind:'collision'}],2)).toEqual([1]);
  });
  it('returns to the opening count after log restoration',()=>{
    expect(comboBeats([log[0],log[3]],1)).toEqual([1]);
  });
  it('raises the chord through pentatonic degrees and caps ultrasonic frequencies and polyphony',()=>{
    const tones=Array.from({length:14},(_,i)=>comboChord(i+1));
    expect(tones.every(chord=>chord.length===3 && chord.every(t=>t.hz<3000))).toBe(true);
    expect(tones.slice(1).every((chord,i)=>chord[0].hz>tones[i][0].hz)).toBe(true);
    expect(comboChord(1000)).toEqual(tones[13]);
    expect(comboChord(2,.12)[0].delay).toBe(.12);
  });
});
