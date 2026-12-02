import { AmbientScore, type Scene } from './bgm';
import { comboChord, playSound, type SoundCue } from './sfx';
import { VoicePool } from './synth';

export interface AudioSettings {
  musicVolume: number;
  sfxVolume: number;
  musicMuted: boolean;
  sfxMuted: boolean;
}
export const defaultAudioSettings: Readonly<AudioSettings> = {
  musicVolume: .4, sfxVolume: .62, musicMuted: false, sfxMuted: false,
};

function volume(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
}

interface Mixer {
  context: AudioContext;
  sfxBus: GainNode;
  musicBus: GainNode;
  sounds: VoicePool;
  score: AmbientScore;
}

export class GameAudio {
  private prefs = { ...defaultAudioSettings };
  private scene: Scene = { act: 1, boss: false, phase: 1 };
  private mixer?: Mixer;
  private wanted = false;
  private disposed = false;
  private resuming?: Promise<void>;

  constructor(settings: Partial<AudioSettings> = {}) { this.configure(settings); }

  get settings(): AudioSettings { return { ...this.prefs }; }

  private sync = (): void => {
    const mix = this.mixer;
    if (!mix) return;
    const now = mix.context.currentTime;
    const music = this.prefs.musicMuted ? 0 : this.prefs.musicVolume;
    const effects = this.prefs.sfxMuted ? 0 : this.prefs.sfxVolume;
    mix.musicBus.gain.setTargetAtTime(music, now, .012);
    mix.sfxBus.gain.setTargetAtTime(effects, now, .012);
    const active = this.wanted && mix.context.state === 'running';
    if (active && music > 0) mix.score.start();
    else mix.score.stop();
    if (!this.wanted || effects===0 || (!active && !this.resuming)) mix.sounds.clear();
  };

  configure(patch: Partial<AudioSettings>): void {
    this.prefs = {
      musicVolume: volume(patch.musicVolume, this.prefs.musicVolume),
      sfxVolume: volume(patch.sfxVolume, this.prefs.sfxVolume),
      musicMuted: typeof patch.musicMuted === 'boolean' ? patch.musicMuted : this.prefs.musicMuted,
      sfxMuted: typeof patch.sfxMuted === 'boolean' ? patch.sfxMuted : this.prefs.sfxMuted,
    };
    this.sync();
  }

  /** Call inside a pointer or keyboard gesture. Creating the game itself opens no audio device. */
  async unlock(): Promise<void> {
    if (this.disposed || typeof globalThis.AudioContext !== 'function') return;
    const wasWanted = this.wanted;
    this.wanted = true;
    try {
      if (!this.mixer) {
        const context = new AudioContext();
        const musicBus = context.createGain(), sfxBus = context.createGain();
        musicBus.gain.value = this.prefs.musicMuted ? 0 : this.prefs.musicVolume;
        sfxBus.gain.value = this.prefs.sfxMuted ? 0 : this.prefs.sfxVolume;
        musicBus.connect(context.destination);
        sfxBus.connect(context.destination);
        const score = new AmbientScore(context, new VoicePool(context, musicBus, 8));
        score.setScene(this.scene);
        this.mixer = { context, musicBus, sfxBus, sounds: new VoicePool(context, sfxBus, 12), score };
        context.addEventListener('statechange', this.sync);
      }
      const { context } = this.mixer;
      if ((context.state !== 'running' || !wasWanted) && !this.resuming) {
        const request = context.resume();
        this.resuming = request;
        try { await request; }
        finally { if (this.resuming === request) this.resuming = undefined; }
      } else if (this.resuming) await this.resuming;
      if (!this.wanted && context.state === 'running') await context.suspend();
      this.sync();
    } catch {
      // Browsers may defer permission or lose the output device. The next gesture can retry.
      this.sync();
    }
  }

  setScene(act: number, boss = false, phase = 1): void {
    this.scene = { act: Math.max(1, Math.min(4, Math.trunc(act) || 1)), boss, phase: phase >= 2 ? 2 : 1 };
    this.mixer?.score.setScene(this.scene);
  }

  private effects():VoicePool|undefined {
    const mix=this.mixer;
    if(!mix || !this.wanted || this.prefs.sfxMuted || this.prefs.sfxVolume===0) return;
    // A trusted keydown may submit its action before resume resolves. Suspended audio time is stationary.
    if(mix.context.state==='running' || (this.resuming && mix.context.state==='suspended')) return mix.sounds;
  }

  play(cue: SoundCue): void {
    const sounds=this.effects();
    if(sounds) playSound(sounds,cue);
  }

  playCombo(beats:readonly number[],reduced:boolean):void {
    const sounds=this.effects();
    if(!sounds) return;
    const accents=beats.slice(reduced?-1:-4);
    accents.forEach((count,i)=>comboChord(count,i*.07).forEach(note=>sounds.tone(note)));
  }

  stopEffects():void { this.mixer?.sounds.clear(); }

  suspend(): void {
    this.wanted = false;
    this.resuming = undefined;
    this.sync();
    const context = this.mixer?.context;
    if (context && context.state !== 'closed') void context.suspend().catch(() => {});
  }

  dispose(): void {
    this.disposed = true;
    this.wanted = false;
    const mix = this.mixer;
    if (!mix) return;
    this.mixer = undefined;
    mix.context.removeEventListener('statechange', this.sync);
    mix.score.stop();
    mix.sounds.clear();
    mix.musicBus.disconnect();
    mix.sfxBus.disconnect();
    if (mix.context.state !== 'closed') void mix.context.close().catch(() => {});
  }
}
