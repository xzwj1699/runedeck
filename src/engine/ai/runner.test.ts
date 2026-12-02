import { describe, expect, it } from 'vitest';
import { deadCardAudit, mergeCards, pairedSeeds, runBatch, simulateRun, summarizeRuns, type CardStats } from './runner';
import { heroes } from '../heroes';

describe('paired balance audit',()=>{
  it('pairs 50 distinct reproducible seeds and reports only legitimate terminal outcomes as wins or defeats',()=>{
    const seeds=pairedSeeds();
    expect(seeds.slice(0,3)).toEqual([2654393344,3530046779,1814678620]);
    expect(new Set(seeds).size).toBe(50);
    const short=simulateRun(seeds[0],'vanguard',{maxActions:1,maxBattleTurns:100});
    expect(short.failure).toBe('run action limit');
    expect(short.outcome).toBe('guard');
    expect(summarizeRuns([short])[0]).toMatchObject({runs:1,wins:0,defeats:0,guards:1});
    expect(mergeCards([short])).toEqual({});
  });
  it('replays paired ascension runs and counts only committed steps, resonances and elevations',()=>{
    const seeds=pairedSeeds(1);
    const atFive=runBatch(seeds,5);
    expect(atFive.map(r=>r.hero)).toEqual(heroes.map(h=>h.id));
    expect(atFive.every(r=>r.seed===seeds[0] && r.ascension===5 && !r.failure)).toBe(true);
    for (const report of atFive) {
      expect(report).toEqual(simulateRun(seeds[0],report.hero,undefined,5));
      expect(report.freeSteps).toBeGreaterThan(0);
      expect(report.resonanceTriggers).toBeGreaterThan(0);
      expect(report.resonantFusions).toBeGreaterThan(0);
      expect(report.resonantFusions).toBeLessThanOrEqual(report.fusions);
      expect([0,1]).toContain(report.mythics);
    }
    expect(atFive.some(r=>r.mythics===1 && r.backstabs>0)).toBe(true);
  });
  it('distinguishes lack of offers from low pick rate, missing hand observations, and lack of a legal play',()=>{
    const offered:CardStats={rewardOffers:1,shopOffers:0,rewardPicks:0,purchases:0,handChecks:0,legalChecks:0,plays:0};
    const audit=deadCardAudit({'resonance':offered,'flicker':{...offered,rewardPicks:1,handChecks:3},
      'scribe':{...offered,rewardPicks:1,handChecks:4,legalChecks:2}});
    expect(audit.neverOffered).not.toContain('resonance');
    expect(audit.offeredNeverPicked).toContain('resonance');
    expect(audit.neverInHand).toContain('resonance');
    expect(audit.observedNeverLegal).toContain('flicker');
    expect(audit.legalNeverPlayed).toContain('scribe');
    expect(audit.neverOffered).not.toContain('strike');
  });
});
describe('legal three-act hero victories',()=>{
  for(const hero of heroes) it(hero.name.en+' defeats every act boss on a deterministic seed',()=>{
    const report=simulateRun(2654393344,hero.id);
    expect(report.outcome).toBe('victory');
    expect(report.failure).toBeUndefined();
    expect(report.defeatedAt).toBeUndefined();
    expect(report.bossWins).toBe(3);
    expect(report.bossFights).toBe(3);
    expect(report.bossTurns).toBeGreaterThanOrEqual(report.bossFights);
    expect(report.bossOpeningKills).toBeLessThanOrEqual(report.bossWins);
    expect(report.rooms).toBe(36);
    expect(report.lastFoes.some(id => ['astral-grandmaster', 'chrono-maw'].includes(id))).toBe(true);
    expect(report.turns).toBeGreaterThan(0);
    expect(Object.values(report.cards).some(c=>c.plays>0)).toBe(true);
  },30000);
});
