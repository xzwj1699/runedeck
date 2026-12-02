import { enemyCatalog,enemyPool,type EnemyDef } from '../combat/enemies/catalog';
import { PRNG } from '../prng';
import type { RunState } from './runState';

/** A chapter's boss is public on its map and independent of room choices and combat rolls. */
export function actBoss(run:RunState):EnemyDef {
  const current=run.phase==='combat' && run.combat?.units.find(unit=>unit.boss);
  if(current){
    const def=enemyCatalog.get(current.templateId);
    if(def?.rank==='boss' && def.act===run.act) return def; // Keep encounters already rolled by older saves.
  }
  const chapter=Math.imul(run.act,0x9e3779b1),tower=Math.imul(run.tower?.cycle??0,0x85ebca6b);
  const seed=Math.imul(run.seed^chapter^tower,0x27d4eb2d);
  return new PRNG(seed).pick(enemyPool(run.act,'boss'));
}
