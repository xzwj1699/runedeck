import './combo.css';
import {announceCombo,clearCombo,comboBeats} from './combo';
import type {CombatInput} from '../engine/combat/input';
import type {CombatState} from '../engine/combat/state';
import type {Lang} from './i18n';
import { bossBeats, clearBossFeedback, reduceBossFeedback } from './bossFeedback';
import { GameAudio, type AudioSettings } from '../audio/controller';
import type { SoundCue } from '../audio/sfx';
import type { RunState } from '../engine/run/runState';
import type { CombatEvent, Unit } from '../engine/types';
import { cancelMotion } from './motion';

const preferencesKey = 'runedeck.presentation.v1';
export type Preferences = AudioSettings & { reduceMotion: boolean };
const reactionAudio: Record<string, SoundCue | undefined> = {
  MELT: 'melt', SUPERCONDUCT: 'shock', DETONATE: 'detonate', OVERLOAD: 'overload', SHATTER: 'shatter',
};

export function approachSound(kind:CombatInput['kind']):SoundCue|undefined {
  if(kind==='approach') return 'approach-step';
  if(kind==='undo-approach') return 'approach-undo';
}

export function eventSounds(events: readonly CombatEvent[], units:readonly Unit[]=[]): SoundCue[] {
  const sounds = new Set<SoundCue>();
  for (const event of events) {
    if (event.kind === 'draw' || event.kind === 'phase' || event.kind === 'play' ||
        event.kind === 'resonance' || event.kind === 'charm') sounds.add(event.kind);
    if (event.kind==='relic') sounds.add('relic-ping');
    if (event.kind==='death' && units.some(u=>u.id===event.unitId && u.boss)) sounds.add('boss-shatter');
    if (event.kind==='intent') sounds.add('enemy-cast');
    if (event.kind==='afterimage' && event.detail==='strike') sounds.add('shadow-strike');
    if (event.kind === 'collision') {
      const cue=event.detail==='wall'?'wall-impact':event.detail==='unit'?'unit-impact':'collision';
      sounds.add(cue);
    }
    if (event.kind === 'damage' && event.amount) sounds.add('clash');
    const reaction = event.kind === 'reaction' && event.detail && reactionAudio[event.detail];
    if (reaction) sounds.add(reaction);
  }
  for(const beat of bossBeats(events)) sounds.add(beat.cue);
  return [...sounds];
}

export function readPreferences(defaults: AudioSettings, raw: string | null): Preferences {
  const prefs = { ...defaults, reduceMotion: false };
  try {
    const data: unknown = JSON.parse(raw ?? '{}');
    if (!data || typeof data !== 'object') return prefs;
    for (const key of ['musicMuted','sfxMuted','reduceMotion'] as const) {
      const value: unknown = Reflect.get(data, key);
      if (typeof value === 'boolean') prefs[key] = value;
    }
    for (const key of ['musicVolume','sfxVolume'] as const) {
      const value: unknown = Reflect.get(data, key);
      if (typeof value === 'number' && value >= 0 && value <= 1) prefs[key] = value;
    }
  } catch { /* A missing or interrupted settings write uses the built-in mix. */ }
  return prefs;
}

export function createPresentation() {
  const audio = new GameAudio();
  let stored: string | null = null;
  try { stored = localStorage.getItem(preferencesKey); } catch { /* Session-only settings. */ }
  const prefs = readPreferences(audio.settings, stored);
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  function apply() {
    audio.configure(prefs);
    const reduced = motionQuery.matches || prefs.reduceMotion;
    document.documentElement.classList.toggle('reduce-motion', reduced);
    if (reduced) {cancelMotion();reduceBossFeedback();document.querySelector('[data-combo-count]')?.classList.add('still');}
  }
  apply();
  motionQuery.addEventListener('change', apply);
  let engaged = false;
  const unlock = () => { engaged = true; void audio.unlock(); };
  document.addEventListener('pointerdown', unlock, { capture:true });
  document.addEventListener('keydown', unlock, { capture:true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { audio.suspend(); cancelMotion(); clearBossFeedback(); clearCombo(); }
    else if (engaged) void audio.unlock();
  });
  window.addEventListener('pagehide', event => {
    cancelMotion(); clearBossFeedback(); clearCombo();
    if (event.persisted) audio.suspend(); else audio.dispose();
  });

  return {
    prefs, audio,
    combo(state:CombatState,events:readonly CombatEvent[],lang:Lang){
      const beats=comboBeats(state.log,events.length);
      if(!beats.length) {
        if(!events.length || events.some(e=>e.kind==='turn')) clearCombo();
        return;
      }
      const reduced=motionQuery.matches || prefs.reduceMotion;
      announceCombo(beats[beats.length-1],lang,reduced);
      audio.playCombo(beats,reduced);
    },
    reduced: () => prefs.reduceMotion || motionQuery.matches,
    scene(run?: RunState) {
      const boss = run?.combat?.units.find(unit => unit.boss && unit.hp > 0);
      audio.setScene(run?.act ?? 1, !!boss, boss?.phase ?? 1);
    },
    change(field: HTMLInputElement) {
      const volume = field.dataset.volume, mute = field.dataset.mute;
      if (volume === 'music' || volume === 'sfx') {
        const v = field.valueAsNumber / 100;
        if (!Number.isFinite(v)) return;
        prefs[volume === 'music' ? 'musicVolume' : 'sfxVolume'] = Math.max(0, Math.min(1, v));
        const output = field.closest('dialog')?.querySelector(`[data-volume-value="${volume}"]`);
        if (output) output.textContent = Math.round(v * 100) + '%';
      } else if (mute === 'music' || mute === 'sfx') {
        prefs[mute === 'music' ? 'musicMuted' : 'sfxMuted'] = field.checked;
      } else if ('reduceMotion' in field.dataset) prefs.reduceMotion = field.checked;
      else return;
      apply();
      try { localStorage.setItem(preferencesKey, JSON.stringify(prefs)); } catch { /* Keep the current mix for the session. */ }
    },
  };
}
