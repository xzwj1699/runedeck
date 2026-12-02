export interface Tone {
  hz: number;
  endHz?: number;
  seconds: number;
  delay?: number;
  wave?: OscillatorType;
  level?: number;
  attack?: number;
}

interface Voice {
  oscillator: OscillatorNode;
  envelope: GainNode;
}

/** Each bus owns a strict polyphony budget. Even delayed notes count toward its budget. */
export class VoicePool {
  private readonly live = new Set<Voice>();

  constructor(private readonly context: AudioContext, private readonly output: AudioNode, readonly limit: number) {}

  get size(): number { return this.live.size; }

  private retire(voice: Voice, stop: boolean): void {
    if (!this.live.delete(voice)) return;
    voice.oscillator.onended = null;
    if (stop) voice.oscillator.stop();
    voice.oscillator.disconnect();
    voice.envelope.disconnect();
  }

  tone(note: Tone, time = this.context.currentTime): void {
    if (this.live.size >= this.limit) {
      const oldest = this.live.values().next().value;
      if (oldest) this.retire(oldest, true);
    }
    const start = Math.max(this.context.currentTime, time + (note.delay ?? 0));
    const end = start + note.seconds;
    const oscillator = this.context.createOscillator(), envelope = this.context.createGain();
    const voice = { oscillator, envelope };
    this.live.add(voice);
    oscillator.type = note.wave ?? 'sine';
    oscillator.frequency.setValueAtTime(note.hz, start);
    if (note.endHz) oscillator.frequency.exponentialRampToValueAtTime(note.endHz, end);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(note.level ?? 0.14, start + (note.attack ?? 0.006));
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(envelope);
    envelope.connect(this.output);
    oscillator.onended = () => this.retire(voice, false);
    oscillator.start(start);
    oscillator.stop(end + 0.005);
  }

  clear(): void {
    for (const voice of this.live) this.retire(voice, true);
  }
}
