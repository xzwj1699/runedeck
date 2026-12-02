import { beforeAll,describe,expect,it } from 'vitest';
import { charms } from '../charms/catalog';
import { heroes } from '../heroes';
import { pairedSeeds,runBatch } from './runner';
import { releaseFailures,summarizeRelease,type ReleaseCohort,type ReleaseEvidence } from './releaseAudit';

describe('release evidence from committed expeditions',()=>{
  let samples:ReleaseCohort[],short:ReleaseEvidence;
  const seeds=pairedSeeds(1);
  beforeAll(()=>{
    samples=(['standard','rift'] as const).flatMap(route=>[0,5,10].map(level=>({
      route,level,seeds,runs:runBatch(seeds,level,'plan',route),
    })));
    short=summarizeRelease(samples,seeds);
  },30_000);

  it('makes six separate paired terminal cohorts and counts both routes once in each boss cell',()=>{
    expect(releaseFailures(short,1)).toEqual([]);
    expect(short).toMatchObject({expeditions:24,terminals:24,guards:{turnPlays:0,combat:0,room:0,expedition:0}});
    expect(short.cohorts.every(c=>c.pairedRuns===4 && c.byHero.every(h=>h.paired && h.plays>0))).toBe(true);
    expect(short.bosses).toHaveLength(21);
    for(const b of short.bosses) {
      const all=samples.filter(c=>c.level===b.level).flatMap(c=>c.runs).flatMap(r=>r.bossEncounters).filter(f=>f.id===b.boss);
      expect(b.encounters).toBe(all.length);
      expect(b.losses).toBe(all.filter(f=>f.outcome==='defeat').length);
      const deaths=all.flatMap(f=>f.deathTurn===null?[]:[f.deathTurn]);
      expect(b.meanDeathTurn).toBe(deaths.length?deaths.reduce((n,t)=>n+t,0)/deaths.length:null);
      expect(b.counterFights).toBe(all.filter(f=>Object.values(f.counters).some(n=>n>0)).length);
    }
    for(const s of short.stones)expect(s.drops+s.events+s.purchases+s.satchels).toBe(s.used+s.remaining);
  });

  it('detects a missing hero even if another hero makes up the expedition total, and rejects incorrect route endings',()=>{
    const first=samples[0],repeat={...first,runs:[first.runs[0],...first.runs.slice(0,3)]};
    expect(releaseFailures(summarizeRelease([repeat,...samples.slice(1)],seeds),1)).toContain('Missing a paired hero/seed or committed card play in standard A0.');
    const rift=samples[3],wrong={...rift,runs:[{...rift.runs[0],outcome:'victory' as const,act:3,rooms:36,keys:[]},...rift.runs.slice(1)]};
    expect(releaseFailures(summarizeRelease([...samples.slice(0,3),wrong,...samples.slice(4)],seeds),1)).toContain('Invalid terminal outcome or paired seed set in rift A0.');
  });

  it('requires coherent accounting, rare-only satchel gifts and a safe death-turn floor even in a short run',()=>{
    const evidence=structuredClone(short);
    const common=evidence.stones.find(s=>s.rarity==='common')!;
    common.satchels++;common.remaining++;
    const missing=evidence.stones.find(s=>s.id!==common.id)!;
    missing.used++;
    evidence.bosses.find(b=>b.act===4)!.minDeathTurn=2;
    evidence.guards.turnPlays=1;
    const problems=releaseFailures(evidence,1);
    expect(problems).toEqual(expect.arrayContaining(['Unbalanced charm inventory: '+common.id+'.','Unbalanced charm inventory: '+missing.id+'.',
      'Invalid terminal fight or premature boss death at A0 rift-sovereign.','Nonzero expedition, room, combat-turn or card-play guard.']));
  });

  // Independent arithmetic fixture for gate thresholds. Real sample aggregation is exercised above.
  function gateFixture():ReleaseEvidence {
    const evidence=structuredClone(short);
    evidence.expeditions=evidence.terminals=400;
    for(const c of evidence.cohorts) {
      const countPerHero=c.level===0 && c.route==='standard'?50:10;
      c.expeditions=4*countPerHero;c.pairedRuns=40;
      c.pairedWins=c.level===0?38:c.level===5?31:22;
      c.wins=Math.round(c.expeditions*c.pairedWins/40);c.defeats=c.expeditions-c.wins;
      c.byHero=heroes.map(h=>({hero:h.id,runs:countPerHero,wins:1,paired:true,plays:100}));
    }
    for(const b of evidence.bosses) Object.assign(b,{encounters:12,wins:9,losses:3,deaths:9,minDeathTurn:3,
      maxDeathTurn:10,meanDeathTurn:6,openingDeaths:0,counterFights:5,counters:{counter:6}});
    for(const s of evidence.stones) Object.assign(s,{offered:3,drops:3,purchases:1,events:1,satchels:0,used:4,eliteUses:1,bossUses:2,remaining:1});
    return evidence;
  }

  it('requires 400 expeditions, a real increase in difficulty, all 20 stones and counterplay by boss and difficulty',()=>{
    const evidence=gateFixture();
    expect(releaseFailures(evidence,50)).toEqual([]);
    expect(evidence.stones.map(s=>s.id)).toEqual(charms.map(c=>c.id));
    evidence.cohorts.find(c=>c.level===10 && c.route==='rift')!.pairedWins=39;
    evidence.stones[0].eliteUses=0;
    const empty=evidence.bosses[0];empty.counterFights=0;
    evidence.terminals--;
    expect(releaseFailures(evidence,50)).toEqual(expect.arrayContaining([
      'Incomplete expedition denominator: expected 400 terminal runs across six cohorts.',
      'Paired difficulty curve outside the acceptance range for rift.',
      'Insufficient encounters, wins, counterplay or unhealthy mean boss death turn at A0 '+empty.boss+'.',
      'Missing real elite or boss use: '+evidence.stones[0].id+'.',
    ]));
  });
});
