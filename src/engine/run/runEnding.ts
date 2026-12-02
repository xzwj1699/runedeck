import { createRun,type RunState } from './runState';
import { createCustomRun } from './custom';

/** A new seed starts a new expedition. Only a same-seed retry retains a dated daily challenge. */
export function restartRun(finished:RunState,seed?:number):RunState|undefined {
  if(finished.phase!=='victory' && finished.phase!=='defeat') return;
  if(seed!==undefined && (!Number.isInteger(seed) || seed<0 || seed>0xffffffff)) return;
  const nextSeed=seed??finished.seed;
  if(finished.custom) return createCustomRun({seed:nextSeed,hero:finished.hero,mutators:finished.custom});
  return createRun(nextSeed,finished.hero,{ascension:finished.ascension,daily:seed===undefined?finished.daily?.date:undefined});
}

export function endingStats(run:RunState) {
  const defeated=run.tower?run.tower.defeated:run.defeated;
  return {
    hero:run.hero,seed:run.seed,act:run.act,defeated,
    fusions:run.deck.filter(card=>!!card.fusedFrom && !card.temporary).length,relics:run.relics.length,
    rooms:run.tower?.rooms??run.visited.length,
  };
}
