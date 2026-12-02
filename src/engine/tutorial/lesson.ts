import { cardCatalog } from '../cards/catalog';
import { fuseCards } from '../cards/fusion';
import { copyCard } from '../cards/types';
import { enemyCatalog,makeEnemy } from '../combat/enemies/catalog';
import type { TurnObserver } from '../combat/turnSequence';
import { applyCombatInput,isCombatInput,type CombatInput } from '../combat/input';
import { validTargets } from '../combat/resolver';
import { createCombat,type CombatState } from '../combat/state';
import { captureTurnStart } from '../combat/turnReset';
import { HEIGHT,samePos,WIDTH } from '../grid';
import type { Tile } from '../types';

export type LessonPhase='walk'|'shove'|'forge'|'fusion'|'complete';
type Opening='walk'|'shove'|'forge';
type LessonInput=CombatInput|{kind:'swap-materials'|'fuse-materials'};
export interface Lesson {
  opening:Opening;
  phase:LessonPhase;
  swapped:boolean;
  battle:CombatState;
  actions:LessonInput[];
}
const foeAt={x:3,y:1},stepTo={x:2,y:1};
export const lessonNumber=(phase:LessonPhase)=>phase==='walk'?1:phase==='shove'?2:3;

function layout(duel=false):CombatState {
  const foe=makeEnemy(enemyCatalog.get('raider')!,foeAt,'training-raider');
  foe.hp=foe.maxHp=duel?20:13;
  const tiles=Array<Tile>(WIDTH*HEIGHT).fill('NORMAL');
  if(!duel) tiles[foeAt.y*WIDTH+foeAt.x+1]='SPIKE';
  const state=createCombat(303,{deck:[],enemies:[foe],tiles});
  if(!duel) state.hand=[copyCard(cardCatalog.get('shove')!)];
  captureTurnStart(state);
  return state;
}
export function lessonMaterials(swapped:boolean){
  const ice=cardCatalog.get('rime-stitch')!,fire=cardCatalog.get('ember-stitch')!;
  return swapped?[fire,ice] as const:[ice,fire] as const;
}
export function forgedLessonCard(swapped:boolean){return fuseCards(...lessonMaterials(swapped));}

export function startLesson(opening:Opening='walk'):Lesson {
  const lesson:Lesson={opening,phase:'walk',swapped:false,battle:layout(),actions:[]};
  // A lesson retry starts after the same genuine inputs as the taught route.
  if(opening!=='walk') actInLesson(lesson,{kind:'step',pos:stepTo});
  if(opening==='forge') actInLesson(lesson,{kind:'play',index:0,cardId:'shove',pos:foeAt});
  lesson.actions=[];
  return lesson;
}
export function retryLesson(lesson:Lesson):Lesson{
  return startLesson(lesson.phase==='walk'?'walk':lesson.phase==='shove'?'shove':'forge');
}

export function actInLesson(lesson:Lesson,input:LessonInput,observe?:TurnObserver):boolean {
  if(lesson.phase==='complete') return false;
  if(input.kind==='swap-materials' || input.kind==='fuse-materials'){
    if(lesson.phase!=='forge') return false;
    if(input.kind==='swap-materials') lesson.swapped=!lesson.swapped;
    else{
      const battle=layout(true);
      battle.hand=[forgedLessonCard(lesson.swapped)];
      captureTurnStart(battle);
      lesson.battle=battle;lesson.phase='fusion';
    }
  }else{
    if(lesson.phase==='forge' || !isCombatInput(input)) return false;
    const state=lesson.battle,from=state.log.length;
    if(!applyCombatInput(state,input,observe)) return false;
    const fresh=state.log.slice(from),foe=state.units.find(u=>u.id==='training-raider')!;
    if(lesson.phase==='walk' && (input.kind==='step' || input.kind==='approach')){
      const index=state.hand.findIndex(c=>c.id==='shove');
      if(index>=0 && validTargets(state,index).some(pos=>samePos(pos,foe.pos))) lesson.phase='shove';
    }else if(lesson.phase==='shove'){
      if(input.kind==='reset'||input.kind==='undo-approach'){
        const index=state.hand.findIndex(c=>c.id==='shove');
        if(!validTargets(state,index).some(pos=>samePos(pos,foe.pos))) lesson.phase='walk';
      }
      if(input.kind==='play' && input.cardId==='shove'){
        const spike=fresh.findIndex(e=>e.kind==='move' && e.unitId===foe.id && e.to && state.tiles[e.to.x+e.to.y*WIDTH]==='SPIKE');
        const wall=fresh.findIndex(e=>e.kind==='collision' && e.unitId===foe.id && e.detail==='wall');
        if(spike>=0 && wall>spike) lesson.phase='forge';
      }
    }else if(lesson.phase==='fusion' && input.kind==='play' && input.cardId===forgedLessonCard(lesson.swapped).id &&
      fresh.some(e=>e.kind==='reaction' && e.detail==='MELT' && e.unitId===foe.id)) lesson.phase='complete';
  }
  lesson.actions.push('pos' in input?{...input,pos:{...input.pos}}:{...input});
  return true;
}

export function writeLesson(lesson:Lesson):string {
  return JSON.stringify({v:1,opening:lesson.opening,actions:lesson.actions});
}
export function readLesson(raw:string):Lesson|undefined{
  try{
    const data:unknown=JSON.parse(raw);
    if(!data || typeof data!=='object' || !('v' in data) || data.v!==1 || !('opening' in data) ||
      (data.opening!=='walk' && data.opening!=='shove' && data.opening!=='forge') || !('actions' in data) || !Array.isArray(data.actions)) return;
    const lesson=startLesson(data.opening);
    for(const input of data.actions as unknown[]){
      const forge=input && typeof input==='object' && 'kind' in input && (input.kind==='swap-materials'||input.kind==='fuse-materials') && Object.keys(input).length===1;
      if(forge){if(!actInLesson(lesson,{kind:input.kind as 'swap-materials'|'fuse-materials'})) return;}
      else if(!isCombatInput(input) || !actInLesson(lesson,input)) return;
    }
    return lesson;
  }catch{return;}
}
