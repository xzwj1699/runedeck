import type { BotAction } from '../src/engine/ai/bot';
import { freeStep, freeStepTargets, previewFreeStep } from '../src/engine/combat/freeStep';
import { previewCardPlay, type ActionPreview } from '../src/engine/combat/preview';
import { endTurn, validTargets } from '../src/engine/combat/resolver';
import { cloneCombat, type CombatState } from '../src/engine/combat/state';
import { shareRun } from '../src/engine/run/serialization';
import type { Pos } from '../src/engine/types';
import { samePos } from '../src/engine/grid';
import { walkRift } from './riftWalk';

export const bossExamples = [
  { id:'monolith-warden', event:'shell-break', seed:1, law:'撞柱' },
  { id:'chain-warden', event:'anchor-break', seed:2654393344, law:'锁行' },
  { id:'twin-crucible', event:'crucible-overload', seed:2654393344, law:'极性' },
  { id:'voltaic-loom', event:'loom-overload', seed:6, law:'断路' },
  { id:'astral-grandmaster', event:'cut-laser', seed:2654393344, law:'天元' },
  { id:'chrono-maw', event:'chrono-recoil', seed:3, law:'定时碎片' },
  { id:'rift-sovereign', event:'rift-lock', seed:2654393344, law:'锚' },
] as const;

export type BossExample = typeof bossExamples[number];
type PlayerAction = BotAction<'play' | 'step'>;
type Opening = { map:string; node:string };
interface Scene { opening:Opening; before:string; action:PlayerAction; forecast:ActionPreview; seals?:{before:string;step?:Pos} }

/** Capture the input to a legal counter, never a forged hand, board, health value or resolved event. */
function findCounter(battle:CombatState, example:BossExample) {
  const boss=battle.units.find(u=>u.templateId===example.id)!;
  const isCounter=(p:ActionPreview | undefined):p is ActionPreview=>!!p &&
    !p.units.some(u=>(u.id===boss.id || u.id==='hero') && u.lethal) &&
    p.events.some(e=>e.kind==='boss' && e.detail===example.event);
  if(example.id==='twin-crucible' && !boss.charge) return;
  if(example.id==='rift-sovereign') {
    for(const pos of freeStepTargets(battle)) {
      const forecast=previewFreeStep(battle,pos);
      if(isCounter(forecast)) return {action:{kind:'step',pos} as const,forecast};
    }
  } else {
    for(const [index] of battle.hand.entries()) for(const pos of validTargets(battle,index)) {
      const forecast=previewCardPlay(battle,index,pos);
      if(!isCounter(forecast)) continue;
      if(example.id==='astral-grandmaster' && !forecast.units.some(u=>
        !u.lethal && !samePos(u.from,u.to) && battle.units.find(v=>v.id===u.id)?.templateId==='star-mirror')) continue;
      return {action:{kind:'play',index,pos} as const,forecast};
    }
  }
}

export function bossScene(example:BossExample):Scene {
  let opening:Opening|undefined, counter:Omit<Scene,'seals'>|undefined, seals:Scene['seals'];
  walkRift(example.seed,(run,action)=>{
    if(action.kind==='enter' && run.map.find(n=>n.id===action.id)?.type==='boss') {
      opening={map:shareRun(run),node:action.id};
    }
    const battle=run.combat;
    if(!opening || !battle || battle.outcome!=='active') return;
    const boss=battle.units.find(u=>u.templateId===example.id && u.hp>0);
    if(!boss) return;
    if(example.id==='astral-grandmaster' && !seals && boss.seals?.length) {
      const steps=freeStepTargets(battle).filter(p=>boss.seals?.some(s=>samePos(s,p)));
      for(const step of [undefined,...steps]) {
        const trial=cloneCombat(battle);
        if(step) freeStep(trial,step);
        endTurn(trial);
        if(trial.outcome==='active' && trial.log.slice(battle.log.length).some(e=>e.detail==='claim-seal')) {
          seals={before:shareRun(run),step};
          break;
        }
      }
    }
    if(counter) return;
    const play=findCounter(battle,example);
    if(play) counter={opening,before:shareRun(run),...play};
  });
  if(!counter) throw new Error('Seed '+example.seed+' did not reach a playable '+example.event);
  return {...counter,seals};
}
