import { damage, samePos, step, toward, unitAt } from '../../board';
import { neighbors, tileAt } from '../../terrain';
import type { BoardState, Intent, Pos, Unit } from '../../types';
import type { Card } from '../../cards/types';
import { chronoMaw } from '../enemies/riftBosses';
import type { CombatState } from '../state';

export const SHARD_ID='time-shard';
export const SHARD_DAMAGE=6;
const isMaw=(u:Unit)=>u.templateId==='chrono-maw' && u.hp>0;

export function timeShard(due: number): Card {
  return { id:SHARD_ID, name:{zh:'定时时砂碎片',en:'Ticking Sand Shard'}, hero:'neutral', rarity:'common', type:'status',
    cost:1, range:'AROUND_HERO', targeting:'SELF', effects:[], sigils:[], temporary:true, shardDue:due, upgraded:false,
    description:{zh:`花费 1 能量拆除。第 ${due} 回合结束时，尚在任意牌堆或手牌中就爆发，对英雄造成 6 点穿甲伤害。`,
      en:`Spend 1 Energy to disarm. At the end of turn ${due}, explode for 6 piercing damage from any pile or the hand.`} };
}

export function chronoForecast(state: BoardState, boss: Unit): {turn:number; intent:Intent}[] {
  if (!isMaw(boss)) return [];
  const hero=state.units.find(u=>u.kind==='hero');
  if (!hero) return [];
  const pattern=boss.phase===2 ? chronoMaw.phaseTwo! : chronoMaw.pattern;
  return [1,2].map(offset=>{
    const turn=(state.turn??1)+offset;
    return {turn,intent:{...pattern[(turn-1)%pattern.length],direction:toward(boss.pos,hero.pos)}};
  });
}

export function chronoRift(boss: Unit): Pos | undefined {
  return isMaw(boss) && boss.timeRift ? {...boss.timeRift} : undefined;
}

export function chronoStart(state: CombatState, boss: Unit): void {
  const hero=state.units.find(u=>u.kind==='hero')!;
  const ideal=step(boss.pos,toward(hero.pos,boss.pos));
  const cells=neighbors(boss.pos).filter(p=>!unitAt(state,p) && tileAt(state,p)!=='CHASM');
  const rift=cells.find(p=>samePos(p,ideal)) ?? cells[(state.turn-1)%Math.max(1,cells.length)];
  if (rift) {
    boss.timeRift={...rift};
    state.log.push({kind:'boss',detail:'chrono-rift',unitId:boss.id,to:{...rift}});
  } else delete boss.timeRift;
  const guard=boss.phase===2 ? 18 : 12;
  boss.block+=guard;
  state.log.push({kind:'block',unitId:boss.id,amount:guard});
  const due=state.turn+1;
  // The array tail is the top of the pile. Put the shard below up to two existing cards.
  state.drawPile.splice(Math.max(0,state.drawPile.length-2),0,timeShard(due));
  state.log.push({kind:'boss',detail:'chrono-shard',unitId:boss.id,amount:due});
}

function recoil(state: BoardState, boss: Unit): void {
  const turn=state.turn??1;
  if (boss.chronoBrokenTurn===turn) return;
  boss.chronoBrokenTurn=turn;
  boss.block=0;
  state.log.push({kind:'boss',detail:'chrono-recoil',unitId:boss.id,to:{...boss.pos},amount:14});
  damage(state,boss,14,true,'mechanic');
}

export function chronoForcedLanding(state: BoardState, unit: Unit): void {
  if (isMaw(unit) && unit.timeRift && samePos(unit.pos,unit.timeRift)) recoil(state,unit);
}

export function chronoCard(state: CombatState, card: Card): void {
  if (card.id===SHARD_ID && card.temporary) state.log.push({kind:'boss',detail:'chrono-defuse',unitId:'hero'});
  if (!card.mythic) return;
  for (const boss of state.units) if (isMaw(boss)) recoil(state,boss);
}

/** A timer belongs to a physical shard. Drawing or reshuffling it cannot reset its deadline. */
export function expireShards(state: CombatState): void {
  let expired=0;
  for (const key of ['hand','drawPile','discardPile'] as const) {
    const pile=state[key];
    if (!pile.some(c=>c.shardDue!==undefined && c.shardDue<=state.turn)) continue;
    state[key]=pile.filter(c=>{
      if (c.id!==SHARD_ID || !c.temporary || c.shardDue===undefined || c.shardDue>state.turn) return true;
      expired++;
      return false;
    });
  }
  if (!expired) return;
  const hero=state.units.find(u=>u.kind==='hero')!;
  for(let i=0;i<expired;i++) {
    state.log.push({kind:'boss',detail:'chrono-expire',unitId:hero.id,amount:SHARD_DAMAGE,to:{...hero.pos}});
    damage(state,hero,SHARD_DAMAGE,true,'mechanic');
  }
}
