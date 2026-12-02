import { readProfile, writeProfile, observeRun } from '../engine/meta/profile';
import type { RunState } from '../engine/run/runState';
import type { Lang } from './i18n';

const profileKey = 'runedeck.profile.v1';

export function localCalendarDay(date = new Date()): string {
  return String(date.getFullYear()) + String(date.getMonth() + 1).padStart(2, '0') +
    String(date.getDate()).padStart(2, '0');
}

export function createJournal() {
  let raw = '';
  try { raw = localStorage.getItem(profileKey) ?? ''; } catch { /* Play remains available in memory. */ }
  const profile = readProfile(raw);
  return {
    profile,
    observe(run: RunState, lang: Lang) {
      const unlocked = observeRun(profile, run);
      if (!unlocked.length) return;
      const region = document.querySelector<HTMLElement>('.achievement-notices') ?? document.createElement('div');
      if (!region.isConnected) {
        region.className = 'achievement-notices';
        region.setAttribute('role','status');
        region.setAttribute('aria-live','polite');
        document.body.append(region);
      }
      const toast = document.createElement('div');
      toast.className = 'achievement-toast';
      toast.textContent = (lang === 'zh' ? '成就解锁 · ' : 'Achievement unlocked · ') + unlocked.map(a=>a.name[lang]).join(' / ');
      region.append(toast);
      window.setTimeout(() => { toast.remove(); if (!region.childElementCount) region.remove(); }, 4300);
    },
    save() {
      const next=writeProfile(profile);
      if(next===raw) return;
      localStorage.setItem(profileKey,next);
      raw=next;
    },
  };
}
