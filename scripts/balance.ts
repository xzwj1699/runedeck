import { performance } from 'node:perf_hooks';
import { allCards } from '../src/engine/cards/catalog';
import { createCombat } from '../src/engine/combat/state';
import { endTurn, playCard, validTargets } from '../src/engine/combat/resolver';
import { deadCardAudit, mergeCards, pairedSeeds, runBatch, summarizeRuns } from '../src/engine/ai/runner';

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
// Both policies may step. The control spends worthwhile cards in place before looking at a step.
const control=process.argv.includes('--compare-steps') ? runBatch(highSeeds,0,'fallback') : undefined;
const stepComparison=control && {seeds:highSeeds,planned:summarizeRuns(runs.filter(r=>highSeeds.includes(r.seed))),
  fallback:summarizeRuns(control),runs:control};
const allRuns=[...runs,...ascensions.flatMap(cohort=>cohort.runs),...(control??[])];
const summary=summarizeRuns(runs);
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
  collisions:runs.reduce((s,r)=>s+r.collisions,0),reactions:runs.reduce((s,r)=>s+r.reactions,0),
};
if(process.argv.includes('--json')) console.log(JSON.stringify({seeds,summary,diagnostic,cards,audit,runs,coldCards,ascensions,stepComparison}));
else {
  if(stepComparison) {
    console.log('Paired A0 wins with proactive or fallback steps');
    console.table(stepComparison.planned.map((row,i)=>({hero:row.hero,runs:row.runs,
      planned:row.wins,fallback:stepComparison.fallback[i].wins})));
  }
  console.log('Paired A0 runs');
  console.table(summary.map(({defeatsByFoe,...row})=>({...row,winRate:(row.winRate*100).toFixed(1)+'%',averageAct:row.averageAct.toFixed(2),averageBossTurns:row.averageBossTurns.toFixed(2)})));
  console.log('Run and throughput metrics',diagnostic);
  console.log('Defeat encounters',Object.fromEntries(summary.map(h=>[h.hero,h.defeatsByFoe])));
  console.log('Most picked cards (rewards and purchases)');console.table(picks.slice(0,8));
  console.log('Least picked offered cards');console.table([...picks].reverse().slice(0,8));
  console.log('Catalog audit ('+allCards.length+' base cards; hand legality sampled before each AI decision)',audit);
  console.log('Previously unpicked utilities (A0)');console.table(coldCards);
  console.log('Paired high ascension runs');
  console.table(ascensions.flatMap(({level,summary})=>summary.map(({hero,runs,wins,defeats,guards,averageBossTurns})=>
    ({level,hero,runs,wins,defeats,guards,averageBossTurns:averageBossTurns.toFixed(2)}))));
  for(const report of allRuns.filter(r=>r.failure || r.guardedEnds)) {
    console.error('A'+report.ascension,report.hero,report.seed,report.failure??'per-turn play guard',report.guardedEnds,report.lastFoes);
  }
}
if(allRuns.some(r=>r.failure || r.guardedEnds>0)) process.exitCode=1;
