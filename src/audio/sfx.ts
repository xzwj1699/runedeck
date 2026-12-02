import type { Tone, VoicePool } from './synth';

export type SoundCue = 'draw' | 'hover' | 'play' | 'clash' | 'collision' | 'wall-impact' | 'unit-impact' | 'melt' | 'shock' |
  'detonate' | 'overload' | 'shatter' | 'forge' | 'victory' | 'phase' |
  'resonance' | 'mythic' | 'approach-step' | 'approach-undo' | 'charm' | 'relic-ping' |
  'defeat' | 'boss-shatter' | 'enemy-cast' | 'shadow-strike' | 'stone-crack' | 'core-burst' | 'mesh-arc' | 'star-cut' | 'anchor-snap' | 'chrono-crack' | 'rift-lock' | 'rift-orbit';

const tone = (hz: number, seconds: number, wave: OscillatorType, level: number, delay = 0, endHz?: number): Tone =>
  ({ hz, seconds, wave, level, delay, endHz });

/** Tuned transients and inharmonic partials are synthesized directly into the SFX bus. */
export const sounds: Record<SoundCue, readonly Tone[]> = {
  resonance:[tone(659.25,.30,'triangle',.12),tone(987.77,.34,'sine',.14,.016)],
  mythic:[tone(196,.72,'sine',.20),tone(293.66,.70,'triangle',.11,.10),tone(440,.83,'sine',.13,.23)],
  'approach-step':[tone(846,.058,'triangle',.13,0,318),tone(1480,.032,'sine',.055,.008,740)],
  'approach-undo':[tone(318,.085,'triangle',.12,0,846),tone(740,.052,'sine',.05,.030,1480)],
  charm:[tone(1174.66,.12,'sine',.075),tone(1567.98,.12,'sine',.055,.045)],
  'relic-ping':[tone(1318.51,.145,'sine',.065)],
  defeat:[tone(261.63,.43,'triangle',.13),tone(196,.51,'sine',.18,.16),tone(130.81,.69,'triangle',.13,.32)],
  'boss-shatter':[tone(70,.38,'triangle',.25,0,29),tone(720,.24,'square',.045,.018,120),tone(1160,.28,'sine',.09,.045,290)],
  'enemy-cast':[tone(184,.13,'triangle',.1,0,415),tone(640,.09,'sine',.07,.034,192)],
  'shadow-strike':[tone(990,.12,'sine',.12,0,290),tone(495,.2,'triangle',.09,.045,190)],
  'stone-crack': [tone(93,.24,'triangle',.32,0,33),tone(481,.08,'sawtooth',.1,.012,74),tone(278,.15,'square',.045,.06,68)],
  'core-burst': [tone(64,.48,'sine',.32,0,26),tone(224,.19,'sawtooth',.13,.02,608),tone(841,.27,'triangle',.12,.06,85)],
  'mesh-arc': [tone(1440,.075,'square',.07,0,230),tone(176,.10,'sawtooth',.11,.055,1920),tone(389,.22,'triangle',.16,.135,49)],
  'star-cut': [tone(2304,.10,'sine',.14,0,4032),tone(1728,.26,'triangle',.13,.025,540),tone(864,.36,'sine',.14,.052,216)],
  'anchor-snap': [tone(572,.15,'square',.055,0,322),tone(949,.27,'sine',.15,.012),tone(149,.22,'triangle',.22,.045,56)],
  'chrono-crack': [tone(121,.22,'triangle',.19,0,1511),tone(1712,.18,'sine',.15,.14,428),tone(288,.24,'sine',.19,.2,72)],
  'rift-lock': [tone(392,.27,'triangle',.18,0,196),tone(622,.35,'sine',.14,.028),tone(932,.43,'sine',.12,.06),tone(78,.4,'sine',.2,.05,39)],
  'rift-orbit': [tone(87,.55,'sine',.18,0,175),tone(262,.41,'triangle',.13,.09,349),tone(523,.35,'sine',.12,.18,698)],
  draw: [tone(185, .065, 'triangle', .12, 0, 610), tone(1100, .024, 'sine', .035, .032)],
  hover: [tone(760, .027, 'sine', .055, 0, 910)],
  play: [tone(490, .074, 'triangle', .23, 0, 135), tone(1260, .023, 'square', .03)],
  clash: [tone(715, .15, 'triangle', .13, 0, 490), tone(1127, .12, 'sine', .09), tone(1849, .09, 'sine', .055)],
  collision: [tone(126, .23, 'sine', .4, 0, 34), tone(95, .08, 'triangle', .18, .012, 61)],
  'wall-impact': [tone(112,.25,'sine',.32,0,37),tone(392,.07,'sawtooth',.095,.014,82),tone(226,.11,'triangle',.11,.056,73)],
  'unit-impact': [tone(187,.095,'triangle',.23,0,46),tone(254,.16,'sine',.21,.04,59),tone(632,.09,'triangle',.10,.044,314)],
  melt: [tone(990, .3, 'sine', .14, 0, 223), tone(1475, .23, 'triangle', .055, .045, 655), tone(620,.21,'sine',.07,.14,310)],
  shock: [tone(140, .08, 'sawtooth', .07, 0, 1400), tone(980, .08, 'square', .035, .065, 185), tone(210,.12,'triangle',.09,.14,1410)],
  detonate: [tone(210, .37, 'triangle', .32, 0, 36), tone(75, .45, 'sine', .29, .03, 29), tone(391,.13,'triangle',.09,.12,112)],
  overload: [tone(265, .15, 'sawtooth', .09, 0, 1320), tone(163, .32, 'triangle', .24, .07, 44), tone(784,.12,'square',.04,.15,196)],
  shatter: [tone(1627, .12, 'sine', .14), tone(2229, .17, 'triangle', .07, .02), tone(3109, .16, 'sine', .045, .046), tone(2137,.22,'sine',.06,.08,1800)],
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

/** Pentatonic accents climb independently of the background score. Limit each burst to twelve voices. */
export function comboChord(count:number,delay=0):Tone[] {
  const degree=Math.max(0,Math.min(13,Math.floor(count)-1));
  const semitones=[0,2,4,7,9][degree%5]+12*Math.floor(degree/5);
  const root=220*2**(semitones/12);
  return [tone(root,.16,'triangle',.14,delay),tone(root*1.5,.13,'sine',.10,delay+.014),
    tone(root*2,.10,'sine',.07,delay+.025)];
}
