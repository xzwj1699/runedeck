import type { Tone, VoicePool } from './synth';

export type SoundCue = 'draw' | 'hover' | 'play' | 'clash' | 'collision' | 'melt' | 'shock' |
  'detonate' | 'overload' | 'shatter' | 'forge' | 'victory' | 'phase';

const tone = (hz: number, seconds: number, wave: OscillatorType, level: number, delay = 0, endHz?: number): Tone =>
  ({ hz, seconds, wave, level, delay, endHz });

/** Tuned transients and inharmonic partials are synthesized directly into the SFX bus. */
export const sounds: Record<SoundCue, readonly Tone[]> = {
  draw: [tone(185, .065, 'triangle', .12, 0, 610), tone(1100, .024, 'sine', .035, .032)],
  hover: [tone(760, .027, 'sine', .055, 0, 910)],
  play: [tone(490, .074, 'triangle', .23, 0, 135), tone(1260, .023, 'square', .03)],
  clash: [tone(715, .15, 'triangle', .13, 0, 490), tone(1127, .12, 'sine', .09), tone(1849, .09, 'sine', .055)],
  collision: [tone(126, .23, 'sine', .4, 0, 34), tone(95, .08, 'triangle', .18, .012, 61)],
  melt: [tone(990, .3, 'sine', .14, 0, 223), tone(1475, .23, 'triangle', .055, .045, 655)],
  shock: [tone(140, .08, 'sawtooth', .07, 0, 1400), tone(980, .08, 'square', .035, .065, 185)],
  detonate: [tone(210, .37, 'triangle', .32, 0, 36), tone(75, .45, 'sine', .29, .03, 29)],
  overload: [tone(265, .15, 'sawtooth', .09, 0, 1320), tone(163, .32, 'triangle', .24, .07, 44)],
  shatter: [tone(1627, .12, 'sine', .14), tone(2229, .17, 'triangle', .07, .02), tone(3109, .16, 'sine', .045, .046)],
  forge: [tone(163, .095, 'triangle', .22, 0, 81), tone(658, .47, 'sine', .16, .04),
    tone(1393, .37, 'sine', .085, .055), tone(1975, .34, 'sine', .04, .075)],
  victory: [tone(392, .23, 'triangle', .14), tone(493.88, .25, 'triangle', .14, .13),
    tone(587.33, .27, 'triangle', .16, .27), tone(783.99, .62, 'sine', .2, .42)],
  phase: [tone(87.31, .61, 'triangle', .2, 0, 65.41), tone(130.81, .53, 'sine', .14, .05),
    tone(261.63, .39, 'triangle', .1, .15, 246.94)],
};

export function playSound(pool: VoicePool, cue: SoundCue): void {
  for (const note of sounds[cue]) pool.tone(note);
}
