import { matchResonance, type ResonanceId } from '../cards/resonances';
import type { Card, EffectStep } from '../cards/types';

const weights: Record<EffectStep['kind'],number> = {
  DAMAGE:1, ROW_DAMAGE:1.35, BLOCK:.72, BLOCK_SLAM:1, COUNTER:.82, PUSH:3.3, PULL:2.6, SWAP:3.2, MOVE:1.05,
  DRAW:3, GAIN_ENERGY:5.2, GAIN_STEP:3, SET_TILE:0, SUMMON:0, OVERCHARGE:3.2, DETONATE_CONSTRUCTS:.8,
  AFTERIMAGE:3, REWIND:1.5,
};

const roles = (card: Card) => card.effects.map(e => e.construct ?? e.tile ?? e.kind);
export function deckProfile(deck: readonly Card[]) {
  const counts=new Map<string,number>();
  for (const card of deck) for (const role of new Set(roles(card))) counts.set(role,(counts.get(role)??0)+1);
  return {
    deck, count:(role:string)=>counts.get(role)??0,
    summons:deck.filter(c=>c.effects.some(e=>e.kind==='SUMMON')).length,
    melee:deck.filter(c=>c.range==='MELEE' || c.range==='REACH_2').length,
  };
}
type Profile = ReturnType<typeof deckProfile>;

const resonanceValue: Record<ResonanceId,number> = {
  'ember-impact':5.2, 'frost-ram':4.5, 'blink-blade':4.4, 'aegis-edge':3.7, 'hook-execution':4.5,
  'venom-flare':6.4, 'storm-circuit':3.5, 'launch-rig':4.2, overclock:5.6, flow:4.2,
  'tidal-push':4.6, 'shadow-step':3, twinned:1.2, colossus:7,
};

function utility(step: EffectStep, profile: Profile): number {
  const {count,melee,summons}=profile;
  if (step.kind==='SET_TILE') {
    const value=step.tile==='CHASM'?7.6+Math.min(5,count('PUSH')) :
      step.tile==='RUNE_AMP'?4.5+Math.min(2,melee*.3) :
      step.tile==='FROST'?3.5+Math.min(3,count('PUSH')) :
      step.tile==='SPIKE'?4.5+Math.min(3,count('PUSH')) :
      step.tile==='SHOCK'?5+Math.min(3,count('FROST')+count('FIRE')) :
      step.tile==='POISON'?3.8+Math.min(3,count('FIRE')) : 4.5+Math.min(3,count('POISON')+count('SHOCK'));
    return value * (step.shape ? 1.45 : 1);
  }
  if (step.kind==='SUMMON') {
    const offensive=step.construct==='explosive-core'?Math.min(4,count('PUSH')+count('DETONATE_CONSTRUCTS')) :
      step.construct==='shield-pillar'?1.5 : Math.min(3,count('OVERCHARGE'));
    return 6.2+offensive+step.amount*.26;
  }
  if (step.kind==='BLOCK_SLAM') return step.amount+Math.min(8,2+count('BLOCK')*1.5);
  if (step.kind==='DETONATE_CONSTRUCTS') return step.amount*(.5+Math.min(.9,summons*.28));
  if (step.kind==='OVERCHARGE') return step.amount*(2.5+Math.min(3,summons*.8));
  if (step.kind==='PULL') return step.amount*(2.1+Math.min(1.4,melee*.3));
  if (step.kind==='AFTERIMAGE') return 2+Math.min(3,(count('DAMAGE')+count('ROW_DAMAGE'))*.5);
  if (step.kind==='REWIND') return 1+Math.min(3,count('AFTERIMAGE')*.8);
  if (step.kind==='PUSH') return step.amount*(3+Math.min(1.7,count('CHASM')+count('FROST')*.3));
  const raw = step.amount * weights[step.kind];
  return step.perEnergy ? raw * 2.2 : raw;
}

export function cardValue(card: Card, profile: Profile): number {
  if (card.type==='status' || card.type==='curse') return -12;
  const printed=card.effects.reduce((sum,step)=>sum+utility(step,profile),0);
  const marks=card.sigils.reduce((sum,sigil)=>sum+(sigil==='ECHO'?5:sigil==='SWIFT'||sigil==='INNATE'?3:2.3),0);
  const resonance=card.resonance ? resonanceValue[card.resonance]*(card.mythic?1.6:1) : 0;
  const effectiveCost = card.xCost ? 2.2 : card.cost;
  const energy=.9+effectiveCost*.52;
  return (printed+marks+resonance+(card.linePierce?1.2:0)+(card.lob ? .6 : 0))/energy;
}

export function rewardValue(card: Card, profile: Profile): number {
  const copies=profile.deck.filter(c=>c.id===card.id).length;
  const partners=profile.deck.filter(c=>!c.fusedFrom && c.type!=='curse' && c.type!=='status');
  const bestRecipe=partners.reduce((best,c)=>{
    const id=matchResonance(card,c);
    return id ? Math.max(best,resonanceValue[id]) : best;
  },0);
  const diversity = Math.max(...roles(card).map(role=>profile.count(role)===0 ? 2.5 : profile.count(role)===1 ? .9 : 0),0);
  return cardValue(card,profile)+bestRecipe*.38+diversity-2.6*copies;
}
