import { charms } from '../charms/catalog';
import { heroes } from '../heroes';
import type { Expedition } from './bot';
import { summarizeBosses } from './bossAudit';
import { mergeCharms, type RunReport } from './runner';

export interface ReleaseCohort {
  route:Expedition;
  level:number;
  seeds:readonly number[];
  runs:readonly RunReport[];
}
const levels=[0,5,10] as const;
const routes=['standard','rift'] as const;

function wins(runs:readonly RunReport[]):number {
  return runs.filter(r=>r.outcome==='victory').length;
}

function cohortResult({route,level,runs,seeds}:ReleaseCohort,pairedSeeds:readonly number[]) {
  const pairedRuns=runs.filter(r=>pairedSeeds.includes(r.seed));
  const byHero=heroes.map(({id})=>{
    const sample=runs.filter(r=>r.hero===id);
    const identities=new Set(sample.filter(r=>r.ascension===level).map(r=>r.seed));
    return {hero:id,runs:sample.length,wins:wins(sample),paired:sample.length===seeds.length && identities.size===seeds.length &&
      seeds.every(seed=>identities.has(seed)),plays:sample.reduce((n,r)=>n+Object.values(r.cards).reduce((sum,c)=>sum+c.plays,0),0)};
  });
  const invalidEndings=runs.filter(r=>{
    if(r.outcome==='guard' || r.failure)return true;
    const validKeys=['red','gold','blue'].every(key=>r.keys.includes(key));
    if(route==='standard' && (r.keys.length || r.act>3)) return true;
    if(r.act===4 && !validKeys) return true;
    if(r.outcome==='defeat')return false;
    return r.act!==(route==='rift'?4:3) || r.rooms!==(route==='rift'?37:36);
  }).length;
  return {route,level,expeditions:runs.length,wins:wins(runs),defeats:runs.filter(r=>r.outcome==='defeat').length,
    invalidEndings,pairedRuns:pairedRuns.length,pairedWins:wins(pairedRuns),byHero};
}

/** Only the two expedition policies belong in the release denominator. Diagnostic controls are separate. */
export function summarizeRelease(cohorts:readonly ReleaseCohort[],pairedSeeds:readonly number[]) {
  const runs=cohorts.flatMap(c=>c.runs);
  const grouped=cohorts.map(c=>cohortResult(c,pairedSeeds));
  const bosses=levels.flatMap(level=>{
    const sample=cohorts.filter(c=>c.level===level).flatMap(c=>c.runs);
    return [...summarizeBosses(sample),...summarizeBosses(sample,true)].map(b=>({level,...b}));
  });
  const ledger=mergeCharms(runs);
  const stones=charms.map(stone=>{
    const c=ledger[stone.id];
    return {id:stone.id,rarity:stone.rarity,offered:c?.offered??0,drops:c?.drops??0,purchases:c?.purchases??0,
      events:c?.events??0,satchels:c?.satchels??0,used:c?.used??0,eliteUses:c?.eliteUses??0,bossUses:c?.bossUses??0,remaining:c?.remaining??0};
  });
  const guards={turnPlays:runs.reduce((n,r)=>n+r.guardedEnds,0),combat:runs.filter(r=>r.failure==='combat turn limit').length,
    room:runs.filter(r=>r.failure==='room action limit').length,expedition:runs.filter(r=>r.failure==='run action limit').length};
  return {expeditions:runs.length,terminals:runs.filter(r=>r.outcome!=='guard').length,cohorts:grouped,bosses,stones,guards,
    missingBossDeaths:runs.reduce((n,r)=>n+r.bossEncounters.filter(f=>f.outcome==='victory' && f.deathTurn===null).length,0)};
}
export type ReleaseEvidence=ReturnType<typeof summarizeRelease>;

export function releaseFailures(evidence:ReleaseEvidence,seedCount:number):string[] {
  const {cohorts,bosses,stones,guards}=evidence, failures:string[]=[];
  const full=seedCount>=50,paired=Math.min(seedCount,10),heroCount=4;
  const expected=heroCount*(seedCount+5*paired);
  if(evidence.expeditions!==expected || evidence.terminals!==expected || cohorts.length!==6)
    failures.push('Incomplete expedition denominator: expected '+expected+' terminal runs across six cohorts.');
  for(const route of routes) {
    const samples=levels.map(level=>cohorts.find(c=>c.route===route && c.level===level));
    for(const [i,level] of levels.entries()) {
      const c=samples[i],label=route+' A'+level;
      const expectedPerHero=level===0 && route==='standard'?seedCount:paired;
      if(!c || c.expeditions!==expectedPerHero*heroCount || c.byHero.length!==heroCount || c.byHero.some(h=>!h.paired || h.runs!==expectedPerHero || !h.plays))
        failures.push('Missing a paired hero/seed or committed card play in '+label+'.');
      if(c && (c.invalidEndings || c.wins+c.defeats!==c.expeditions || c.pairedRuns!==heroCount*paired))
        failures.push('Invalid terminal outcome or paired seed set in '+label+'.');
    }
    if(full && samples.every(c=>c!==undefined)) {
      const [low,mid,high]=samples.map(c=>c!.pairedWins/c!.pairedRuns);
      // Fixed, paired seeds. Allow one campaign of A0/A5 sampling variation and require A10 to be materially harder.
      if(low<.65 || mid<.35 || high<.15 || mid>low+1/(heroCount*paired) || high>mid+1/(heroCount*paired) || low-high<.10)
        failures.push('Paired difficulty curve outside the acceptance range for '+route+'.');
    }
  }
  if(Object.values(guards).some(n=>n!==0)) failures.push('Nonzero expedition, room, combat-turn or card-play guard.');
  if(evidence.missingBossDeaths) failures.push('Cleared boss encounter without a boss death event.');
  if(bosses.length!==21 || new Set(bosses.map(b=>b.level+'/'+b.boss)).size!==21)failures.push('Incomplete seven-boss by three-difficulty matrix.');
  for(const b of bosses) {
    const label='A'+b.level+' '+b.boss;
    const floor=b.act===4?3:2;
    if(b.openingDeaths || (b.minDeathTurn!==null && b.minDeathTurn<floor) || b.wins+b.losses!==b.encounters)
      failures.push('Invalid terminal fight or premature boss death at '+label+'.');
    if(full && (b.encounters<3 || !b.wins || !b.counterFights || b.meanDeathTurn===null || b.meanDeathTurn<floor || b.meanDeathTurn>15))
      failures.push('Insufficient encounters, wins, counterplay or unhealthy mean boss death turn at '+label+'.');
  }
  for(const s of stones) {
    if(s.drops>s.offered || s.drops+s.purchases+s.events+s.satchels!==s.used+s.remaining ||
       s.eliteUses+s.bossUses>s.used || (s.satchels>0 && s.rarity!=='rare'))
      failures.push('Unbalanced charm inventory: '+s.id+'.');
    if(full && (!s.used || !s.eliteUses || !s.bossUses)) failures.push('Missing real elite or boss use: '+s.id+'.');
  }
  if(stones.length!==20 || new Set(stones.map(s=>s.id)).size!==20) failures.push('Incomplete 20-charm ledger.');
  return failures;
}
