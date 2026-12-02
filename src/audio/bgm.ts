import type { Tone, VoicePool } from './synth';

export interface Scene { act: number; boss: boolean; phase: number }
interface Score {
  root: number;
  beat: number;
  scale: readonly number[];
  phrase: readonly number[];
  wave: OscillatorType;
  attack:number;
  sustain:number;
  accent:Tone;
  accentBeats:readonly number[];
}

const scores: Score[] = [
  // Short stone plucks echo off the gallery's slow low pedal.
  { root:146.83, beat:.58, scale:[0,3,5,7,10], phrase:[0,2,1,4,3,1], wave:'triangle', attack:.012, sustain:1.3,
    accent:{hz:293.66,endHz:219.99,seconds:.16,wave:'triangle',level:.046}, accentBeats:[3] },
  // The furnace bellows answer an uneven metallic hammer pattern.
  { root:164.81, beat:.48, scale:[0,1,5,7,8], phrase:[0,3,1,4,2], wave:'triangle', attack:.02, sustain:.72,
    accent:{hz:104,endHz:43,seconds:.17,wave:'sawtooth',level:.048}, accentBeats:[1,3,6] },
  // Widely spaced upper harmonics hang over the observatory.
  { root:130.81, beat:.67, scale:[0,2,5,7,11], phrase:[0,4,2,1,3,1,2], wave:'sine', attack:.055, sustain:2.1,
    accent:{hz:1046.5,seconds:.7,wave:'sine',level:.032,attack:.06}, accentBeats:[2,7] },
  // A descending tritone phrase meets a rising, off-beat pulse in the rift.
  { root:110, beat:.54, scale:[0,1,6,7,10], phrase:[4,3,0,2,1,2,0], wave:'sine', attack:.11, sustain:1.85,
    accent:{hz:77.78,endHz:155.56,seconds:.27,wave:'triangle',level:.09,attack:.06}, accentBeats:[1,5,7] },
];
const frequency = (root: number, semitones: number) => root * 2 ** (semitones / 12);

/** Interleave a slow pedal and a changing scale-degree phrase. The boss adds an ostinato. */
export function phraseStep(scene: Scene, step: number): { duration: number; notes: Tone[] } {
  const score = scores[scene.act - 1] ?? scores[0];
  const urgent = scene.boss && scene.phase > 1;
  const duration = score.beat * (urgent ? .56 : scene.boss ? .76 : 1);
  const bar = Math.floor(step / 8);
  const shift = [0, 5, 3, 0, 7, 5][bar % 6];
  const root = frequency(score.root, shift - (scene.boss ? 5 : 0));
  const degree = score.phrase[(step + Math.floor(bar / 2)) % score.phrase.length];
  const notes: Tone[] = [];
  if (step % 4 === 0) {
    notes.push({ hz: root / 2, wave: 'sine', seconds: duration * 3.8, level: .13, attack: .12 });
    notes.push({ hz: root * 1.5, wave: 'triangle', seconds: duration * 3.6, level: .035, attack: .17 });
  }
  if (step % 4 !== 3 || scene.boss) {
    notes.push({ hz: frequency(root, 12 + score.scale[degree]), wave: score.wave,
      seconds: duration * score.sustain, level: .075, attack: score.attack });
  }
  if (score.accentBeats.includes(step % 8)) notes.push(score.accent);
  if (scene.boss && (urgent || step % 2 === 0)) {
    notes.push({ hz: root * .75, endHz: root / 2, wave: 'triangle', seconds: duration * .66, level: .12 });
  }
  return { duration, notes };
}

export class AmbientScore {
  private timer?: ReturnType<typeof setInterval>;
  private nextTime = 0;
  private step = 0;
  private scene: Scene = { act: 1, boss: false, phase: 1 };

  constructor(private readonly context: AudioContext, private readonly voices: VoicePool) {}

  setScene(scene: Scene): void {
    if (this.scene.act === scene.act && this.scene.boss === scene.boss && this.scene.phase === scene.phase) return;
    this.scene = scene;
    this.step = 0;
    this.voices.clear();
    this.nextTime = this.context.currentTime + .015;
    if (this.timer !== undefined) this.tick();
  }

  private tick(): void {
    const now = this.context.currentTime;
    // If a callback was throttled, skip its backlog rather than playing stale notes at once.
    if (this.nextTime < now) this.nextTime = now + .015;
    while (this.nextTime < now + .22) {
      const phrase = phraseStep(this.scene, this.step++);
      for (const note of phrase.notes) this.voices.tone(note, this.nextTime);
      this.nextTime += phrase.duration;
    }
  }

  start(): void {
    if (this.timer !== undefined) return;
    this.nextTime = this.context.currentTime + .015;
    this.tick();
    this.timer = setInterval(() => this.tick(), 100);
  }

  stop(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
    this.voices.clear();
  }
}
