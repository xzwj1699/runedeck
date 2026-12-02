import { expect, it } from 'vitest';
import { eventSounds, readPreferences } from './presentation';

const defaults = { musicVolume: 0.3, sfxVolume: 0.7, musicMuted: false, sfxMuted: false };

it('restores independent audio channels and the manual motion preference across sessions', () => {
  const saved = { ...defaults, musicVolume: 0.15, sfxVolume: 0, musicMuted: true, reduceMotion: true };
  expect(readPreferences(defaults, JSON.stringify(saved))).toEqual(saved);
  expect(readPreferences(defaults, 'invalid')).toEqual({ ...defaults, reduceMotion:false });
  expect(readPreferences(defaults, '{"musicVolume":-1,"sfxMuted":"false","sfxVolume":0.45}'))
    .toEqual({ ...defaults, sfxVolume:0.45, reduceMotion:false });
});

it('retains distinct reaction and impact sounds without emitting one voice per damage step', () => {
  expect(eventSounds([{kind:'play'}, {kind:'damage',amount:2}, {kind:'damage',amount:3},
    {kind:'collision'}, {kind:'reaction',detail:'MELT'}, {kind:'reaction',detail:'SUPERCONDUCT'},
    {kind:'draw'}, {kind:'phase'}])).toEqual(['play','clash','collision','melt','shock','draw','phase']);
});
