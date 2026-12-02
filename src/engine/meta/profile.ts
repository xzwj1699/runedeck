import { copyCard, type Card, type HeroId } from '../cards/types';
import { isSavedCard } from '../run/saveValidation';
import { heroes } from '../heroes';
import { puzzleActionCount, puzzleResult, type PuzzleAttempt } from '../puzzles/session';
import { puzzles } from '../puzzles/catalog';
import type { RunState } from '../run/runState';
import { achievements, type Achievement } from './achievements';
import { codexEntries, codexKey, type CodexCategory } from './codex';

export interface HistoryEntry {
  id: string;
  hero: HeroId;
  seed: number;
  act: number;
  rooms: number;
  ascension: number;
  dailyDate?: string;
  outcome: 'victory' | 'defeat';
  score: number;
}
export interface Profile {
  version: 1;
  nextAttempt: number;
  ascension: Record<HeroId, number>;
  achievements: string[];
  discovered: string[];
  history: HistoryEntry[];
  dailyBest: HistoryEntry[];
  mythicHall: Card[];
  puzzleBests:Record<string,number>;
  towerBest:{cycle:number;act:number;rooms:number};
}

export function createProfile(): Profile {
  return { version:1,nextAttempt:1,ascension:{vanguard:0,elementalist:0,artificer:0,chronoblade:0},achievements:[],discovered:[],history:[],dailyBest:[],mythicHall:[],puzzleBests:{},towerBest:{cycle:0,act:0,rooms:0} };
}

/** Allocate an identity only when the local player actually starts an attempt. Simulation RNG is independent. */
export function beginAttempt(profile: Profile, run: RunState): void {
  if (!run.custom && run.journalId === undefined) run.journalId = profile.nextAttempt++;
}

const entries = new Set(codexEntries.map(entry=>entry.key));

function discover(profile: Profile, run: RunState): void {
  const seen = new Set(profile.discovered);
  const record = (category: CodexCategory,id: string) => {
    const key = codexKey(category,id);
    if (!seen.has(key) && entries.has(key)) { seen.add(key); profile.discovered.push(key); }
  };
  const card = (c: Card) => {
    record('card',c.id);
    for (const parent of c.fusedFrom ?? []) record('card',parent);
    for (const s of c.sigils) record('sigil',s);
  };
  run.deck.forEach(card);
  for (const owned of run.deck) {
    if (owned.resonance) record('resonance',owned.resonance);
    if (owned.mythic && !owned.temporary) {
      const previous = profile.mythicHall.findIndex(c => c.id === owned.id);
      if (previous === -1) profile.mythicHall.push(copyCard(owned));
      else if (profile.mythicHall[previous].sigils.length < owned.sigils.length) profile.mythicHall[previous] = copyCard(owned);
    }
  }
  run.relics.forEach(id=>record('relic',id));
  for(const id of run.belt ?? []) record('charm',id);
  if(run.reward?.charm) record('charm',run.reward.charm);
  run.reward?.cards.forEach(card);
  if (run.reward?.relic) record('relic',run.reward.relic);
  for (const offer of run.shop?.offers ?? []) {
    if (offer.charm) record('charm',offer.charm);
    if (offer.card) card(offer.card);
    if (offer.relic) record('relic',offer.relic);
    if (offer.sigil) record('sigil',offer.sigil);
  }
  const battle = run.combat;
  if (!battle) return;
  for(const id of battle.belt ?? []) record('charm',id);
  battle.hand.forEach(card);
  for (const c of [...battle.hand,...battle.drawPile,...battle.discardPile]) if (c.resonance) record('resonance',c.resonance);
  for (const unit of battle.units) if (unit.kind === 'enemy') record('enemy',unit.templateId);
  for (const event of battle.log) {
    if (event.kind === 'reaction' && event.detail) record('reaction',event.detail);
    if (event.kind === 'charm' && event.detail) record('charm',event.detail);
  }
}

function recordCompletion(profile: Profile, run: RunState): void {
  if (run.tower || (run.phase !== 'victory' && run.phase !== 'defeat')) return;
  const level = run.ascension ?? 0;
  const date = run.daily?.date;
  const id = [run.hero,run.seed,level,date ?? 'standard',run.journalId ?? 'legacy'].join('/');
  const previous=profile.history.findIndex(entry=>entry.id===id);
  if(previous>=0){
    const recorded=profile.history[previous];
    if(run.phase!=='victory' || run.act!==4 || (recorded.act===4 && recorded.outcome==='victory')) return;
    // A reopened branch can improve the same attempt to the true ending.
    profile.history.splice(previous,1);
  }
  const row: HistoryEntry = {
    id, hero:run.hero, seed:run.seed, act:run.act, rooms:run.visited.length, ascension:level,
    outcome:run.phase, ...(date && { dailyDate:date }),
    score:run.visited.length*100 + run.gold + 2*run.hp + level*100 + (run.phase==='victory' ? 1000 : 0),
  };
  profile.history.unshift(row);
  if (!date && run.phase==='victory' && profile.ascension[run.hero]===level) {
    profile.ascension[run.hero] = Math.min(10,level+1);
  }
  if (!date) return;
  const best = profile.dailyBest.find(entry=>entry.dailyDate===date);
  if (best && best.score>=row.score) return;
  profile.dailyBest = [...profile.dailyBest.filter(entry=>entry.dailyDate!==date),row]
    .sort((a,b)=>(b.dailyDate ?? '').localeCompare(a.dailyDate ?? ''));
}

/** Safe to call after each action, before and after settlement, and again on reload. */
export function observeRun(profile: Profile, run: RunState): Achievement[] {
  if(run.custom) return [];
  profile.nextAttempt = Math.max(profile.nextAttempt,(run.journalId ?? 0)+1);
  discover(profile,run);
  recordCompletion(profile,run);
  if (run.tower) {
    const previous=profile.towerBest;
    const {cycle,rooms}=run.tower;
    if (cycle>previous.cycle || (cycle===previous.cycle && (run.act>previous.act ||
        (run.act===previous.act && rooms>previous.rooms)))) {
      profile.towerBest={cycle,act:run.act,rooms};
    }
  }
  const fresh = achievements.filter(rule=>!profile.achievements.includes(rule.id) && rule.earned(run,profile));
  profile.achievements.push(...fresh.map(rule=>rule.id));
  return fresh;
}

/** One best per board, so reloads and retries cannot inflate completion totals. */
export function recordPuzzleWin(profile:Profile, attempt:PuzzleAttempt):boolean {
  if (puzzleResult(attempt)!=='won') return false;
  const count=puzzleActionCount(attempt);
  const previous=profile.puzzleBests[attempt.id];
  if (count===0 || (previous!==undefined && previous<=count)) return false;
  profile.puzzleBests[attempt.id]=count;
  return true;
}

export function writeProfile(profile: Profile): string { return JSON.stringify(profile); }

const record = (value: unknown): value is Record<string,unknown> =>
  !!value && typeof value==='object' && !Array.isArray(value);
const integer = (value: unknown): value is number => typeof value==='number' && Number.isSafeInteger(value) && value>=0;
const levels = (value: unknown) => integer(value) && value<=10;
const heroIds = heroes.map(h=>String(h.id));
const knownAchievements = new Set(achievements.map(a=>a.id));
function historyRow(value: unknown): boolean {
  return record(value) && typeof value.id==='string' && heroIds.includes(String(value.hero)) &&
    integer(value.seed) && integer(value.act) && value.act>=1 && value.act<=4 &&
    integer(value.rooms) && integer(value.score) && levels(value.ascension) &&
    (value.outcome==='victory' || value.outcome==='defeat') &&
    (value.dailyDate===undefined || (typeof value.dailyDate==='string' && /^\d{8}$/.test(value.dailyDate)));
}
function validModeRecords(p:Record<string,unknown>):boolean {
  const tower=p.towerBest;
  return record(p.puzzleBests) && Object.entries(p.puzzleBests).every(([id,n])=>
    puzzles.some(board=>board.id===id) && integer(n) && n>0) &&
    record(tower) && integer(tower.rooms) && integer(tower.cycle) && integer(tower.act) &&
    (tower.cycle===0 ? tower.act===0 && tower.rooms===0 : tower.act>=1 && tower.act<=3);
}

function validProfile(value: unknown): value is Profile {
  if (!record(value) || value.version!==1 || !integer(value.nextAttempt) || value.nextAttempt<1) return false;
  const unlocked = value.ascension;
  return validModeRecords(value) && record(unlocked) && heroIds.every(id=>levels(unlocked[id])) &&
    Array.isArray(value.discovered) && value.discovered.every(id=>typeof id==='string' && entries.has(id)) &&
    Array.isArray(value.achievements) && value.achievements.every(id=>typeof id==='string' && knownAchievements.has(id)) &&
    Array.isArray(value.history) && value.history.every(historyRow) && Array.isArray(value.dailyBest) &&
    value.dailyBest.every(row=>historyRow(row) && record(row) && typeof row.dailyDate==='string') &&
    Array.isArray(value.mythicHall) && value.mythicHall.every(c=>isSavedCard(c) && c.mythic && !c.temporary);
}

export function readProfile(raw: string): Profile {
  try {
    const value: unknown = JSON.parse(raw);
    if (record(value) && value.mythicHall === undefined) value.mythicHall = [];
    if (record(value) && record(value.ascension) && value.ascension.chronoblade === undefined) {
      value.ascension.chronoblade = 0;
    }
    if (record(value)) {
      if (value.puzzleBests===undefined) value.puzzleBests={};
      if (value.towerBest===undefined) value.towerBest={cycle:0,act:0,rooms:0};
    }
    if (validProfile(value)) return value;
  } catch { /* Missing or damaged local journal. Gameplay saves are independent. */ }
  return createProfile();
}
