import { isCombatInput, type CombatInput } from '../combat/input';
import { HAND_CAP, handCapacity, type CombatState } from '../combat/state';
import { hasSavedCombatShape } from '../run/saveValidation';
import type { CombatEvent } from '../types';
import { CHARM_RULES, EARLY_CUSTOM_RULES, CUSTOM_RULES, LEGACY_RULES, MAX_ACTIONS, REPLAY_RULES, RESET_RULES, type BattleReplay } from './format';

const record=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==='object' && !Array.isArray(v);
const bound=(v:unknown,min:number,max:number)=>typeof v==='number' && Number.isSafeInteger(v) && v>=min && v<=max;
const identifier=(v:unknown)=>typeof v==='string' && /^[A-Za-z0-9_.:+-]{1,200}$/.test(v);
const receipt=(v:unknown)=>typeof v==='string' && /^[0-9a-f]{16}$/.test(v);
const events:ReadonlySet<CombatEvent['kind']>=new Set(['move','collision','damage','death','turn','play','intent',
  'block','draw','reaction','tile','status','summon','relic','phase','affix','vanish','free-step','backstab','resonance','boss','afterimage','charm','discard-charm']);

/** Inspect the parsed wire tree before it reaches a recursive serializer or the combat resolver. */
export function boundedTree(value:unknown):boolean {
  const queue:[unknown,number][]=[[value,0]];
  let visited=0;
  while(queue.length) {
    const [node,depth]=queue.pop()!;
    if(depth>24 || ++visited>250_000) return false;
    if(typeof node==='string' && node.length>32_768) return false;
    if(typeof node==='number' && !Number.isSafeInteger(node)) return false;
    if(node && typeof node==='object') {
      const entries=Object.entries(node);
      if(entries.length>30_000 || (!Array.isArray(node) && entries.length>128)) return false;
      for(const [key,item] of entries) {
        if(key==='__proto__' || key==='constructor' || key==='prototype') return false;
        queue.push([item,depth+1]);
      }
    }
  }
  return true;
}

function validPosition(value:Record<string,unknown>):boolean {
  if(!bound(value.freeSteps,0,100_000) || !bound(value.maxFreeSteps,0,100_000) || !bound(value.turn,1,1_000_000) ||
    !bound(value.rng,1,0xffffffff) || !bound(value.energy,0,1_000_000) || !bound(value.maxEnergy,0,1_000_000)) return false;
  if([value.echoTurn,value.energyPenalty,value.counter,value.bonusGold].some(n=>n!==undefined && !bound(n,0,1_000_000_000))) return false;
  const s=value as unknown as CombatState;
  const cards=[...s.hand,...s.drawPile,...s.discardPile,...(s.crucibleMaterials??[])];
  if(s.hand.length>handCapacity(s) || s.units.length>512 || cards.length>1024 || s.log.length>30_000 ||
    cards.some(c=>!identifier(c.id) || !c.range || c.effects.length>64 ||
      c.effects.some(e=>e.amount>1_000_000 || (e.domino!==undefined && typeof e.domino!=='boolean')))) return false;
  if(s.units.some(u=>!identifier(u.id) || !identifier(u.templateId) || (u.ownerId!==undefined && !identifier(u.ownerId)) ||
      u.maxHp<1 || u.maxHp>1_000_000_000 || (u.intent?.range??0)>1000 ||
      Object.keys(u.status??{}).some(k=>!['chill','burn','poison','vulnerable'].includes(k)))) return false;
  if(s.log.some(e=>!events.has(e.kind) || (e.amount!==undefined && !Number.isSafeInteger(e.amount)) ||
    (e.detail!==undefined && typeof e.detail!=='string') || (e.unitId!==undefined && !identifier(e.unitId)) ||
    (e.targetId!==undefined && !identifier(e.targetId)))) return false;
  const living=s.units.filter(u=>u.hp>0);
  if(new Set(s.units.map(u=>u.id)).size!==s.units.length || new Set(living.map(u=>u.pos.x+5*u.pos.y)).size!==living.length) return false;
  const hero=living.some(u=>u.kind==='hero'),enemy=living.some(u=>u.kind==='enemy');
  return s.outcome===(hero?(enemy?'active':'victory'):'defeat');
}

export function validStart(value:unknown):value is CombatState {
  if (!record(value) || !hasSavedCombatShape(value) || !validPosition(value)) return false;
  const opening=value.turnStart;
  const step=value.approachUndo;
  return [opening,step].every(f=>f===undefined || (record(f) && record(f.position) && validPosition({...f.position,log:[]})));
}

export function validReplayShape(value:unknown):value is BattleReplay {
  if(!record(value) || Object.keys(value).length!==7 || value.version!==1 || ![CHARM_RULES,EARLY_CUSTOM_RULES,CUSTOM_RULES,REPLAY_RULES,LEGACY_RULES,RESET_RULES].some(r=>r===value.rules) || !bound(value.act,1,4) ||
    !Array.isArray(value.actions) || value.actions.length>MAX_ACTIONS ||
    !Array.isArray(value.checks) || value.checks.length!==value.actions.length+1 || !value.checks.every(receipt) ||
    !record(value.final) || Object.keys(value.final).length!==3 || !receipt(value.final.digest) || !bound(value.final.turn,1,1_000_000) ||
    !['active','victory','defeat'].includes(String(value.final.outcome)) || !validStart(value.initial)) return false;
  if((value.rules===CUSTOM_RULES || value.rules===EARLY_CUSTOM_RULES)!==(value.initial.custom!==undefined)) return false;
  if (value.rules===LEGACY_RULES || value.rules===RESET_RULES) {
    const initial=value.initial;
    if ([initial,initial.turnStart?.position].some(s=>s && (s.belt!==undefined || s.charmEcho!==undefined)) ||
      initial.log.some(e=>e.kind==='charm' || e.kind==='discard-charm') ||
      value.actions.some(a=>record(a) && (a.kind==='charm' || a.kind==='discard-charm'))) return false;
  }
  if (value.rules===LEGACY_RULES && (value.initial.turnStart || value.initial.turnResetUsed ||
    value.actions.some(a=>record(a) && a.kind==='reset'))) return false;
  if(value.rules!==REPLAY_RULES && value.rules!==CUSTOM_RULES &&
    (value.initial.approachUndo || value.actions.some(a=>record(a) && (a.kind==='approach' || a.kind==='undo-approach')))) return false;
  const cap=handCapacity(value.initial);
  return value.actions.every(a=>validReplayInput(a,cap));
}

export function validReplayInput(a:unknown,cap=HAND_CAP):a is CombatInput {
  if(!isCombatInput(a)) return false;
  const keys=Object.keys(a);
  if(a.kind==='end' || a.kind==='reset' || a.kind==='undo-approach') return keys.length===1;
  if(a.kind==='discard-charm') return keys.length===3;
  if(Object.keys(a.pos).length!==2) return false;
  if(a.kind==='charm') return keys.length===4;
  return a.kind==='step'?keys.length===2:keys.length===4 && a.index<cap && identifier(a.cardId);
}
