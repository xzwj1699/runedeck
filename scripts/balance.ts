import { performance } from 'node:perf_hooks';
import { allCards } from '../src/engine/cards/catalog';
import { createCombat } from '../src/engine/combat/state';
import { endTurn, playCard, validTargets } from '../src/engine/combat/resolver';
import { deadCardAudit, mergeCards, mergeCharms, pairedSeeds, runBatch, summarizeRuns } from '../src/engine/ai/runner';
import { summarizeBosses } from '../src/engine/ai/bossAudit';

const sampleArg=process.argv.find(arg=>arg.startsWith('--seeds='));
const seeds=pairedSeeds(sampleArg===undefined?50:Number(sampleArg.slice(8)));
const start=performance.now();
const runs=runBatch(seeds);
const elapsed=(performance.now()-start)/1000;
const highSeeds=seeds.slice(0,10);
const ascensions=[5,10].map(level=>{
  const runs=runBatch(highSeeds,level);
  return {level,seeds:highSeeds,summary:summarizeRuns(runs),runs};
});
const regularBosses=[{level:0,runs},...ascensions].flatMap(c=>summarizeBosses(c.runs).map(f=>({level:c.level,...f})));
// A separate, paired cohort pays the Treasure and Campfire costs. The standard campaigns keep
// their normal ending and deck economy; failures en route remain in the expedition denominator.
const riftCohorts=[0,5,10].map(level=>{
  const runs=runBatch(highSeeds,level,'plan','rift');
  const [boss]=summarizeBosses(runs,true);
  return {level,seeds:highSeeds,runs,expeditions:runs.length,threeKeys:runs.filter(r=>r.keys.length===3).length,...boss};
});
// Both policies may step. The control spends worthwhile cards in place before looking at a step.
const control=process.argv.includes('--compare-steps') ? runBatch(highSeeds,0,'fallback') : undefined;
const stepComparison=control && {seeds:highSeeds,planned:summarizeRuns(runs.filter(r=>highSeeds.includes(r.seed))),
  fallback:summarizeRuns(control),runs:control};
const allRuns=[...runs,...ascensions.flatMap(cohort=>cohort.runs),...riftCohorts.flatMap(cohort=>cohort.runs),...(control??[])];
const charmLedger=mergeCharms(allRuns);
const summary=summarizeRuns(runs);
// Check paired seed identity as well as totals so one duplicated expedition cannot mask a missing hero.
const requiredHeroes=['vanguard','elementalist','artificer','chronoblade'] as const;
const a0Cohorts=requiredHeroes.map(hero=>{
  const sample=runs.filter(r=>r.ascension===0 && r.hero===hero);
  const playedSeeds=new Set(sample.map(r=>r.seed));
  return {hero,expeditions:sample.length,paired:sample.length===seeds.length && seeds.every(s=>playedSeeds.has(s)),
    cardPlays:sample.reduce((n,r)=>n+Object.values(r.cards).reduce((count,c)=>count+c.plays,0),0),
    imagesPlaced:sample.reduce((n,r)=>n+r.imagesPlaced,0),imageHits:sample.reduce((n,r)=>n+r.imageHits,0),
    rewinds:sample.reduce((n,r)=>n+r.rewinds,0)};
});
const cards=mergeCards(runs);
const audit=deadCardAudit(cards);
const turns=runs.reduce((n,r)=>n+r.turns,0);
const picks=Object.entries(cards).filter(([,c])=>c.rewardOffers+c.shopOffers>0)
  .map(([id,c])=>({id,offered:c.rewardOffers+c.shopOffers,picked:c.rewardPicks+c.purchases,plays:c.plays}))
  .sort((a,b)=>b.picked-a.picked||b.offered-a.offered||a.id.localeCompare(b.id));

// These sixteen reward-pool cards were offered but never acquired in the M12 paired A0 cohort.
const utilityIds=['exchange','iron-lure','shale-loom','loomstone','sleet-line','voltaic-cross','reed-flute',
  'prism-baffle','retrieval-line','service-hatch','blueprint-roll','ember-script','rime-script','spark-script','venom-script','scribe'];
const coldCards=utilityIds.map(id=>{
  const card=cards[id];
  return {id,offered:(card?.rewardOffers??0)+(card?.shopOffers??0),
    picked:(card?.rewardPicks??0)+(card?.purchases??0),plays:card?.plays??0};
});

function rawThroughput(turnCount:number):number {
  const t=performance.now();
  let state=createCombat(17);
  for(let turn=0;turn<turnCount;turn++){
    if(state.outcome!=='active'||state.turn>24) state=createCombat(turn+17);
    // One affordable card targeting the first legal square, then the complete enemy/terrain/draw lifecycle.
    const index=state.hand.findIndex((_,i)=>validTargets(state,i).length>0);
    if(index>=0) playCard(state,index,validTargets(state,index)[0]);
    endTurn(state);
  }
  return turnCount/((performance.now()-t)/1000);
}
const diagnostic={
  totalRuns:runs.length,terminals:runs.filter(r=>r.outcome!=='guard').length,turns,
  aiTurnsPerSecond:Math.round(turns/elapsed),rawTurnsPerSecond:Math.round(rawThroughput(20000)),
  battles:runs.reduce((n,r)=>n+r.battles,0),bossesDefeated:runs.reduce((n,r)=>n+r.bossWins,0),
  combatTurnLimitHits:runs.filter(r=>r.failure==='combat turn limit').length,
  roomActionLimitHits:runs.filter(r=>r.failure==='room action limit').length,
  runActionLimitHits:runs.filter(r=>r.failure==='run action limit').length,
  guardedEndTurns:runs.reduce((s,r)=>s+r.guardedEnds,0),
  maxTurnPlays:Math.max(...runs.map(r=>r.maxTurnPlays)),maxBattleTurns:Math.max(...runs.map(r=>r.maxBattleTurns)),
  fusions:runs.reduce((s,r)=>s+r.fusions,0),relicPurchases:runs.reduce((s,r)=>s+r.relicPurchases,0),
  freeSteps:runs.reduce((s,r)=>s+r.freeSteps,0),backstabs:runs.reduce((s,r)=>s+r.backstabs,0),
  resonantFusions:runs.reduce((s,r)=>s+r.resonantFusions,0),mythics:runs.reduce((s,r)=>s+r.mythics,0),
  resonanceTriggers:runs.reduce((s,r)=>s+r.resonanceTriggers,0),
  imagesPlaced:runs.reduce((n,r)=>n+r.imagesPlaced,0),imageHits:runs.reduce((n,r)=>n+r.imageHits,0),
  rewinds:runs.reduce((n,r)=>n+r.rewinds,0),
  collisions:runs.reduce((s,r)=>s+r.collisions,0),reactions:runs.reduce((s,r)=>s+r.reactions,0),
};
const guardTotals={
  turnPlays:allRuns.reduce((n,r)=>n+r.guardedEnds,0),
  combat:allRuns.filter(r=>r.failure==='combat turn limit').length,
  room:allRuns.filter(r=>r.failure==='room action limit').length,
  expedition:allRuns.filter(r=>r.failure==='run action limit').length,
};
const failures:string[]=[];
if (runs.length!==4*seeds.length || a0Cohorts.some(c=>!c.paired || !c.cardPlays))
  failures.push('The four heroes must each complete the same A0 seed cohort and play cards.');
if (sampleArg===undefined && runs.length!==200) failures.push('The default ordinary A0 benchmark requires 200 expeditions.');
if (allRuns.some(r=>r.failure || r.guardedEnds>0)) failures.push('An expedition reached a guard or attempted an illegal action.');
if (allRuns.some(r=>r.bossOpeningKills>0)) failures.push('A boss unit died on turn one.');
if (riftCohorts.some(c=>c.minDeathTurn!==null && c.minDeathTurn<3)) failures.push('The Sovereign fell before turn three.');
if (allRuns.some(r=>r.bossEncounters.some(f=>f.outcome==='victory' && f.deathTurn===null))) failures.push('Missing boss death event in a won fight.');
if (seeds.length>=50) {
  const deployed=Object.values(charmLedger);
  if(!deployed.some(c=>c.eliteUses) || !deployed.some(c=>c.bossUses)) failures.push('Missing real charm plays in elite or boss rooms.');
  const chrono=a0Cohorts.find(c=>c.hero==='chronoblade')!;
  if (!chrono.imagesPlaced || !chrono.imageHits || !chrono.rewinds) failures.push('Missing resolved Chronoblade placement, copied attack or rewind in its A0 cohort.');
  if (regularBosses.some(f=>!f.wins)) failures.push('At least one regular boss has no victory in a full difficulty cohort.');
  if (riftCohorts.some(f=>!f.wins || f.encounters<3)) failures.push('Insufficient Sovereign encounters or no Sovereign victory in a full difficulty cohort.');
  if ([...regularBosses,...riftCohorts].some(f=>!Object.keys(f.counters).length)) failures.push('No resolved counterplay recorded for a sampled boss and difficulty.');
}
if(process.argv.includes('--json')) console.log(JSON.stringify({seeds,summary,diagnostic,cards,audit,runs,coldCards,ascensions,stepComparison,regularBosses,riftCohorts,guardTotals,a0Cohorts,charmLedger,failures}));
else {
  if(stepComparison) {
    console.log('Paired A0 wins with proactive or fallback steps');
    console.table(stepComparison.planned.map((row,i)=>({hero:row.hero,runs:row.runs,
      planned:row.wins,fallback:stepComparison.fallback[i].wins})));
  }
  console.log('Paired A0 runs');
  console.table(summary.map(({defeatsByFoe,...row})=>({...row,winRate:(row.winRate*100).toFixed(1)+'%',averageAct:row.averageAct.toFixed(2),averageBossTurns:row.averageBossTurns.toFixed(2)})));
  console.log('A0 acceptance · '+runs.length+' ordinary expeditions · actions counted from committed plays and resolved events');
  console.table(a0Cohorts);
  console.log('Run and throughput metrics',diagnostic);
  console.log('Charm offers, acquisitions and actual committed uses across '+allRuns.length+' expeditions');
  console.table(charmLedger);
  console.log('Defeat encounters',Object.fromEntries(summary.map(h=>[h.hero,h.defeatsByFoe])));
  console.log('Most picked cards (rewards and purchases)');console.table(picks.slice(0,8));
  console.log('Least picked offered cards');console.table([...picks].reverse().slice(0,8));
  console.log('Catalog audit ('+allCards.length+' base cards; hand legality sampled before each AI decision)',audit);
  console.log('Previously unpicked utilities (A0)');console.table(coldCards);
  console.log('Paired high ascension runs');
  console.table(ascensions.flatMap(({level,summary})=>summary.map(({hero,runs,wins,defeats,guards,averageBossTurns})=>
    ({level,hero,runs,wins,defeats,guards,averageBossTurns:averageBossTurns.toFixed(2)}))));
  console.log('Encounter wins require clearing the escorts. The death-turn mean and range use the boss unit’s own recorded deaths, including deaths followed by a player defeat. Encounters with surviving bosses count toward win rate.');
  console.table(regularBosses.map(({counters,...f})=>({...f,winRate:f.winRate===null?'—':(f.winRate*100).toFixed(1)+'%',
    meanBattleTurns:f.meanBattleTurns?.toFixed(2)??'—', meanDeathTurn:f.meanDeathTurn?.toFixed(2)??'—',counterEvents:JSON.stringify(counters)})));
  console.log('Independent three-key expeditions and Sovereign encounters');
  console.table(riftCohorts.map(({runs,seeds,counters,...f})=>({...f,winRate:f.winRate===null?'—':(f.winRate*100).toFixed(1)+'%',
    meanBattleTurns:f.meanBattleTurns?.toFixed(2)??'—', meanDeathTurn:f.meanDeathTurn?.toFixed(2)??'—',counterEvents:JSON.stringify(counters)})));
  console.log('All expedition guard totals',guardTotals);
  for(const report of allRuns.filter(r=>r.failure || r.guardedEnds)) {
    console.error('A'+report.ascension,report.hero,report.seed,report.failure??'per-turn play guard',report.guardedEnds,report.lastFoes);
  }
}
for(const failure of failures) console.error(failure);
if(failures.length) process.exitCode=1;
