import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { phraseStep } from './bgm';
import { GameAudio } from './controller';
import { sounds, type SoundCue } from './sfx';

class Parameter {
  value = 0;
  setValueAtTime(value: number): void { this.value = value; }
  setTargetAtTime(value: number): void { this.value = value; }
  exponentialRampToValueAtTime(value: number): void { this.value = value; }
}
class Node {
  output?: Node;
  disconnected = false;
  connect(node: Node): void { this.output = node; }
  disconnect(): void { this.output = undefined; this.disconnected = true; }
}
class Gain extends Node { gain = new Parameter(); }
class Oscillator extends Node {
  frequency = new Parameter();
  type = 'sine';
  onended: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
}
class AudioDevice {
  static devices: AudioDevice[] = [];
  state = 'suspended';
  currentTime = 1;
  destination = new Node();
  gains: Gain[] = [];
  oscillators: Oscillator[] = [];
  listeners = new Set<() => void>();
  defer?: () => Promise<void>;
  constructor() { AudioDevice.devices.push(this); }
  createGain(): Gain { const gain = new Gain(); this.gains.push(gain); return gain; }
  createOscillator(): Oscillator {
    const oscillator = new Oscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }
  addEventListener(_: string, fn: () => void): void { this.listeners.add(fn); }
  removeEventListener(_: string, fn: () => void): void { this.listeners.delete(fn); }
  change(state: string): void { this.state = state; this.listeners.forEach(fn => fn()); }
  resume = vi.fn(async () => { if (this.defer) await this.defer(); this.change('running'); });
  suspend = vi.fn(async () => { this.change('suspended'); });
  close = vi.fn(async () => { this.change('closed'); });
  voices(): Oscillator[] { return this.oscillators.filter(node => !node.disconnected); }
}

let player: GameAudio;
beforeEach(() => {
  vi.useFakeTimers();
  AudioDevice.devices = [];
  vi.stubGlobal('AudioContext', AudioDevice);
  player = new GameAudio();
});
afterEach(() => { player.dispose(); vi.unstubAllGlobals(); vi.useRealTimers(); });
const device = () => AudioDevice.devices[0];

describe('procedural audio lifecycle', () => {
  it('creates no audio device on construction, pre-gesture scene changes, or hover', async () => {
    player.setScene(2, true, 2);
    player.play('hover');
    player.configure({ musicVolume: .23 });
    expect(AudioDevice.devices).toHaveLength(0);
    await player.unlock();
    await player.unlock();
    expect(AudioDevice.devices).toHaveLength(1);
    expect(device().resume).toHaveBeenCalledTimes(1);
    expect(device().gains[0].gain.value).toBe(.23);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('mutes all seven break cues and the sovereign shift on the effects bus independently of music',async()=>{
    const bossSounds:SoundCue[]=['stone-crack','core-burst','mesh-arc','star-cut','anchor-snap','chrono-crack','rift-lock','rift-orbit'];
    player.configure({sfxMuted:true,musicMuted:true});
    await player.unlock();
    for(const cue of bossSounds) player.play(cue);
    expect(device().oscillators).toHaveLength(0);
    player.configure({sfxMuted:false});
    for(const cue of bossSounds) player.play(cue);
    expect(device().oscillators).toHaveLength(bossSounds.reduce((total,cue)=>total+sounds[cue].length,0));
  });

  it('silences all seven impact instruments independently and synthesizes their distinct pitch envelopes when unmuted',async()=>{
    const effects:SoundCue[]=['wall-impact','unit-impact','melt','shock','detonate','overload','shatter'];
    player.configure({musicMuted:true,sfxMuted:true});
    await player.unlock();
    for(const cue of effects) player.play(cue);
    expect(device().oscillators).toHaveLength(0);
    player.configure({sfxMuted:false});
    const signatures=effects.map(cue=>{
      const start=device().oscillators.length;
      player.play(cue);
      const notes=device().oscillators.slice(start);
      expect(notes.length).toBe(sounds[cue].length);
      return JSON.stringify(notes.map(n=>[n.type,n.frequency.value,n.start.mock.calls]));
    });
    expect(new Set(signatures).size).toBe(7);
  });

  it('routes combo chords through the effects mix and plays one chord with reduced motion', async () => {
    player.configure({ musicMuted: true, sfxMuted: true });
    await player.unlock();
    player.playCombo([1, 2, 3], false);
    expect(device().voices()).toHaveLength(0);
    player.configure({ sfxMuted: false });
    player.playCombo([1, 2, 3], true);
    expect(device().voices()).toHaveLength(3);
    const last = device().voices().map(voice => voice.frequency.value);
    player.playCombo([1, 2, 3], false);
    expect(device().voices()).toHaveLength(12);
    expect(device().voices().slice(-3).map(voice => voice.frequency.value)).toEqual(last);
    player.configure({ sfxVolume: 0 });
    player.playCombo([4], false);
    expect(device().voices()).toHaveLength(0);
  });

  it('caps busy effects at twelve oscillators, disconnects stolen voices, and reaps finished notes', async () => {
    player.configure({ musicMuted: true });
    await player.unlock();
    for (const cue of Object.keys(sounds) as SoundCue[]) {
      player.play(cue);
      expect(device().voices().length).toBeLessThanOrEqual(12);
    }
    expect(device().voices()).toHaveLength(12);
    expect(device().oscillators[0].disconnected).toBe(true);
    expect(device().oscillators[0].stop).toHaveBeenCalledTimes(2);
    for (const voice of device().voices()) voice.onended?.();
    expect(device().voices()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clamps independently controlled channels and silences only the selected bus', async () => {
    player.configure({ musicVolume: 10, sfxVolume: -.2 });
    await player.unlock();
    expect(player.settings).toMatchObject({ musicVolume: 1, sfxVolume: 0 });
    const notes = device().voices().length;
    player.play('forge');
    expect(device().voices()).toHaveLength(notes);
    player.configure({ musicMuted: true, sfxVolume: .33 });
    expect(device().voices()).toHaveLength(0);
    player.play('forge');
    expect(device().voices()).toHaveLength(sounds.forge.length);
    player.configure({ sfxMuted: true, musicMuted: false, musicVolume: NaN });
    expect(vi.getTimerCount()).toBe(1);
    expect(device().gains.slice(0, 2).map(g => g.gain.value)).toEqual([1, 0]);
  });

  it('stops suspended and disposed sessions and resumes without leaking audio devices or intervals', async () => {
    await player.unlock();
    player.play('draw');
    player.suspend();
    expect(device().voices()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
    player.play('forge');
    expect(device().voices()).toHaveLength(0);
    await player.unlock();
    expect(vi.getTimerCount()).toBe(1);
    const ctx = device();
    ctx.change('suspended');
    expect(vi.getTimerCount()).toBe(0);
    ctx.change('running');
    expect(vi.getTimerCount()).toBe(1);
    player.dispose(); player.dispose();
    await player.unlock();
    expect(ctx.close).toHaveBeenCalledTimes(1);
    expect(ctx.voices()).toHaveLength(0);
    expect(ctx.listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(AudioDevice.devices).toHaveLength(1);
  });

  it('prevents stale resume promises from restarting a suspended page', async () => {
    await player.unlock();
    player.suspend();
    let complete!: () => void;
    device().defer = () => new Promise<void>(resolve => { complete = resolve; });
    const unlock = player.unlock();
    const repeated = player.unlock();
    player.suspend();
    complete();
    await Promise.all([unlock, repeated]);
    expect(device().state).toBe('suspended');
    expect(vi.getTimerCount()).toBe(0);
    expect(device().voices()).toHaveLength(0);
  });

  it('keeps the game usable with unsupported audio or a rejected resume operation', async () => {
    vi.stubGlobal('AudioContext', undefined);
    await player.unlock();
    player.play('draw');
    expect(AudioDevice.devices).toHaveLength(0);
    vi.stubGlobal('AudioContext', AudioDevice);
    await player.unlock();
    player.suspend();
    device().resume.mockRejectedValueOnce(new Error('activation required'));
    await player.unlock();
    expect(vi.getTimerCount()).toBe(0);
    await player.unlock();
    expect(vi.getTimerCount()).toBe(1);
  });
});

describe('generative ambient score', () => {
  it('voices different scales and motifs in all four acts, with faster two-phase boss arrangements', () => {
    const signatures: string[] = [];
    for (const act of [1, 2, 3, 4]) {
      const calm = { act, boss: false, phase: 1 }, boss = { act, boss: true, phase: 1 };
      const phases = [calm, boss, { ...boss, phase: 2 }].map(scene => phraseStep(scene, 0));
      expect(phases[0].duration).toBeGreaterThan(phases[1].duration);
      expect(phases[1].duration).toBeGreaterThan(phases[2].duration);
      signatures.push(...phases.map(phrase => JSON.stringify(phrase)));
      expect(phraseStep(calm, 8)).not.toEqual(phraseStep(calm, 0));
    }
    expect(new Set(signatures).size).toBe(12);
  });

  it('routes the hidden fourth act through the controller and changes both instrumentation and rhythm',async()=>{
    player.setScene(3); await player.unlock();
    const third=device().voices().map(v=>[v.type,v.frequency.value]);
    player.setScene(4);
    expect(device().voices().map(v=>[v.type,v.frequency.value])).not.toEqual(third);
    const accents=[1,2,3,4].map(act=>Array.from({length:8},(_,step)=>
      phraseStep({act,boss:false,phase:1},step).notes.map(n=>[n.wave,n.attack,n.seconds])));
    expect(new Set(accents.map(pattern=>JSON.stringify(pattern))).size).toBe(4);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('changes score without stacking schedulers, skips throttled backlogs, and caps music voices', async () => {
    await player.unlock();
    const prior = device().voices();
    player.setScene(3, true, 2);
    expect(prior.every(v => v.disconnected)).toBe(true);
    expect(vi.getTimerCount()).toBe(1);
    device().currentTime += 1000;
    const before = device().oscillators.length;
    vi.advanceTimersByTime(100);
    expect(device().oscillators.length - before).toBeLessThanOrEqual(4);
    for (let tick = 0; tick < 50; tick++) {
      device().currentTime += .2;
      vi.advanceTimersByTime(100);
      expect(device().voices().length).toBeLessThanOrEqual(8);
    }
  });
});
