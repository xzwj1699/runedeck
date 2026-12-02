import { samePos, unitAt } from '../board';
import { laserTiles, sealTiles } from '../combat/bosses/astral';
import { loomNetwork } from '../combat/bosses/loom';
import { SHARD_DAMAGE } from '../combat/bosses/chrono';
import { getHero, type CombatState } from '../combat/state';
import { tileAt } from '../terrain';
import type { Unit } from '../types';

// The ordinary evaluator already prices exact HP, Block and the forecast enemy phase. These
// terms price lasting board control and the *next* opportunities the one-turn horizon misses.
type LawValue=(state:CombatState,boss:Unit)=>number;
const laws:Record<string,LawValue|undefined>={
  'monolith-warden':(s,b)=>Math.max(0,(b.stoneOpenUntil??0)-s.turn+1)*3,
  'chain-warden':(s,b)=>b.lockedRow===getHero(s).pos.y ? -2.5 : 0,
  'twin-crucible':(_s,b)=>-2*(b.charge??0),
  'voltaic-loom':(s,b)=>{
    if (!b.charge || tileAt(s,getHero(s).pos)!=='SHOCK') return 0;
    return loomNetwork(s,b).some(p=>samePos(p,getHero(s).pos)) ? -3.5 : 0;
  },
  'astral-grandmaster':(s,b)=>{
    const ray=laserTiles(s,b);
    const firingOnBoss=ray.some(p=>samePos(p,b.pos));
    const seal=sealTiles(b).some(p=>{
      const u=unitAt(s,p);
      return u?.kind==='hero' || u?.kind==='construct';
    });
    return (firingOnBoss?4:0)+(seal?3:0)+(s.starPowerTurn===s.turn || s.starRewardPending?4:0);
  },
  'chrono-maw':(s)=>{
    // Timers are announced in the combat log and survive shuffles. Never inspect pile order.
    let cost=0;
    for (const pile of [s.hand,s.drawPile,s.discardPile]) for (const c of pile) {
      if (c.shardDue!==undefined) cost+=c.shardDue<=s.turn ? SHARD_DAMAGE*.8 : SHARD_DAMAGE*.35;
    }
    return -cost;
  },
  'rift-sovereign':(s,b)=>b.riftClaimTurn===s.turn ? 3 : 0,
};

export function bossPositionValue(state:CombatState,boss:Unit):number {
  return laws[boss.templateId]?.(state,boss)??0;
}
