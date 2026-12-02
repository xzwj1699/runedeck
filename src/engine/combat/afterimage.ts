import { damage, inBounds, samePos, unitAt } from '../board';
import { inRange, manhattan } from '../cards/range';
import type { EffectStep, RangeSpec } from '../cards/types';
import { moveUnit } from '../grid';
import { attackAmount } from '../terrain';
import type { BoardState, CombatEvent, DamageType, Pos, Unit } from '../types';
import { chainAllowsCrossing } from './bosses/chain';

export { placeAfterimage } from './afterimageMarks';

export function rewind(board:BoardState,hero:Unit,to:Pos):boolean {
  const images=board.afterimages;
  if(hero.hp<=0 || !inBounds(to) || !images?.some(p=>samePos(p,to)) || unitAt(board,to) || !chainAllowsCrossing(board,hero.pos,to)) return false;
  const from={...hero.pos};
  // Spend the destination before moving: the relic may immediately create a new mark at departure.
  board.afterimages=images.filter(p=>!samePos(p,to));
  board.log.push({kind:'afterimage',detail:'rewind',unitId:hero.id,from,to:{...to}});
  return moveUnit(board,hero,to);
}

export const directEffect=(kind:EffectStep['kind'])=>kind==='DAMAGE' || kind==='BLOCK_SLAM' || kind==='ROW_DAMAGE';

interface ImageAttack {
  state:BoardState;
  geometry:RangeSpec;
  hero:Unit;
  pos:Pos;
  target?:Unit;
  damageType?:DamageType;
}

function imageVictims(ctx:ImageAttack,source:Unit,row:boolean):Unit[] {
  const {state,geometry,pos,target}=ctx;
  if(row && geometry.range==='AROUND_HERO')
    return state.units.filter(u=>u.kind==='enemy' && u.hp>0 && manhattan(u.pos,source.pos)===1);
  if(row && geometry.range==='HERO_ROW' && geometry.linePierce)
    return state.units.filter(u=>u.kind==='enemy' && u.hp>0 && u.pos.y===source.pos.y);
  if(row && geometry.range!=='HERO_ROW') {
    if(!inRange(state,source,geometry,pos)) return [];
    return state.units.filter(u=>u.kind==='enemy' && u.hp>0 && u.pos.y===pos.y);
  }
  return target?.kind==='enemy' && target.hp>0 && inRange(state,source,geometry,target.pos) ? [target] : [];
}

function missReason(ctx:ImageAttack,source:Unit,row:boolean):CombatEvent['reason'] {
  const {state,geometry,pos,target}=ctx;
  if(row && (geometry.range==='AROUND_HERO' || (geometry.range==='HERO_ROW' && geometry.linePierce))) return 'no-target';
  const rowAim=row && geometry.range!=='HERO_ROW';
  if(!rowAim && (!target || target.kind!=='enemy' || target.hp<=0)) return 'no-target';
  const aim=rowAim?pos:target!.pos;
  if(inRange(state,source,geometry,aim)) return 'no-target';
  return inRange({...state,units:[]},source,geometry,aim)?'blocked':'range';
}

/** Copy only the printed direct hit. No recursive card, sigil, resonance, movement, draw or Energy triggers. */
export function releaseAfterimages(ctx:ImageAttack,effect:EffectStep):void {
  const {state,hero,geometry}=ctx;
  const marks=state.afterimages;
  if(!marks?.length) return;
  state.afterimages=[];
  const base=effect.amount+(effect.kind==='BLOCK_SLAM'?hero.block:0);
  for(const origin of marks) {
    const source={...hero,pos:origin};
    const victims=imageVictims(ctx,source,effect.kind==='ROW_DAMAGE');
    if(!victims.length) {
      state.log.push({kind:'afterimage',detail:'miss',reason:missReason(ctx,source,effect.kind==='ROW_DAMAGE'),from:{...origin},to:{...ctx.pos}});
      continue;
    }
    const power=attackAmount(state,source,base);
    for(const victim of victims) {
      const rear=(geometry.range==='MELEE' || geometry.range==='REACH_2') && origin.x>victim.pos.x;
      const lost=damage(state,victim,Math.floor(power*(rear?1.3:1)),false,ctx.damageType??'direct',state.playerAction,'afterimage');
      state.log.push({kind:'afterimage',detail:'strike',targetId:victim.id,amount:lost,from:{...origin},to:{...victim.pos},...(rear && {backstab:true})});
    }
  }
}
