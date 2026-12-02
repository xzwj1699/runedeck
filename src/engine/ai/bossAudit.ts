import { enemies } from '../combat/enemies/catalog';
import type { CombatState } from '../combat/state';

/** Only public, resolved counterplay signals. Forecast events never enter this ledger. */
const counters:Record<string,readonly string[]>={
  'monolith-warden':['shell-break'],
  'chain-warden':['anchor-break'],
  'twin-crucible':['crucible-overload'],
  'voltaic-loom':['loom-overload'],
  'astral-grandmaster':['cut-laser','claim-seal'],
  'chrono-maw':['chrono-recoil','chrono-defuse'],
  'rift-sovereign':['rift-lock'],
};

export interface BossEncounter {
  id:string;
  outcome:CombatState['outcome'];
  battleTurns:number;
  deathTurn:number|null;
  charmUses:number;
  counters:Record<string,number>;
}

export function auditBoss(combat:CombatState):BossEncounter|undefined {
  const boss=combat.units.find(u=>u.boss);
  if (!boss) return;
  const result:BossEncounter={id:boss.templateId,outcome:combat.outcome,battleTurns:combat.turn,deathTurn:null,charmUses:0,counters:{}};
  let turn=1;
  for (const e of combat.log) {
    if (e.kind==='turn') turn=e.amount??turn;
    if (e.kind==='charm') result.charmUses++;
    if (e.kind==='death' && e.unitId===boss.id) result.deathTurn??=turn;
    if (e.kind==='boss' && e.detail && counters[boss.templateId]?.includes(e.detail)) {
      result.counters[e.detail]=(result.counters[e.detail]??0)+1;
    }
  }
  return result;
}

export function summarizeBosses(runs:readonly {bossEncounters:BossEncounter[]}[],rift=false) {
  const encounters=runs.flatMap(r=>r.bossEncounters);
  return enemies.filter(foe=>foe.rank==='boss' && (foe.act===4)===rift).sort((a,b)=>a.act-b.act).map(foe=>{
    const fights=encounters.filter(f=>f.id===foe.id);
    const deaths=fights.flatMap(f=>f.deathTurn===null?[]:[f.deathTurn]);
    const wins=fights.filter(f=>f.outcome==='victory').length;
    const counters:Record<string,number>={};
    for (const f of fights) for (const [event,count] of Object.entries(f.counters)) counters[event]=(counters[event]??0)+count;
    return {
      boss:foe.id,act:foe.act,encounters:fights.length,wins,losses:fights.filter(f=>f.outcome==='defeat').length,
      counterFights:fights.filter(f=>Object.values(f.counters).some(n=>n>0)).length,winRate:fights.length?wins/fights.length:null,
      meanBattleTurns:fights.length ? fights.reduce((sum,f)=>sum+f.battleTurns,0)/fights.length : null,
      deaths:deaths.length,meanDeathTurn:deaths.length?deaths.reduce((a,b)=>a+b,0)/deaths.length:null,
      minDeathTurn:deaths.length?Math.min(...deaths):null,maxDeathTurn:deaths.length?Math.max(...deaths):null,
      openingDeaths:deaths.filter(turn=>turn===1).length,charmUses:fights.reduce((sum,f)=>sum+f.charmUses,0),counters,
    };
  });
}
