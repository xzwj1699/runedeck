import { cells } from '../cards/range';
import { conductiveShock, isElement, neighbors, paintReaction, paintTile, tileAt, visitConduit, type Element } from '../elements';
import { addStatus } from '../terrain';
import { unitAt } from '../grid';
import type { CombatState } from '../combat/state';
import type { Pos,Status } from '../types';

const cross=(p:Pos)=>[p,...neighbors(p)];
export function crossTargets(s:CombatState,element:Element):Pos[] {
  return cells.filter(p=>cross(p).some(q=>tileAt(s,q)!==element || !!unitAt(s,q)));
}
export function paintCross(s:CombatState,p:Pos,element:Element,poison:number):void {
  for(const q of cross(p)) {
    paintTile(s,q,element);
    const unit=unitAt(s,q);
    if(unit && element==='POISON') addStatus(unit,'poison',poison-1);
  }
}
export function stormTargets(s:CombatState):Pos[] {
  return cells.filter(p=>{
    if(cells.some(q=>q.y===p.y && tileAt(s,q)!=='SHOCK')) return true;
    let occupied=false;
    visitConduit(s,p,q=>{if(unitAt(s,q)) occupied=true;});
    return occupied;
  });
}
export function stormRow(s:CombatState,p:Pos,power:number):void {
  // Connect the whole row before discharging. An occupant of a five-tile network takes one hit.
  for(const q of cells) if(q.y===p.y) paintTile(s,q,'SHOCK',0);
  conductiveShock(s,p,power);
}

const statusElements:readonly [Status,Element][]=[['poison','POISON'],['chill','FROST'],['burn','FIRE']];
/** Pair an existing surface/status with an element already present on the board. */
export function meltWave(s:CombatState):{pos:Pos;element:Element}[] {
  const wave:{pos:Pos;element:Element}[]=[];
  for(const pos of cells) {
    const tile=tileAt(s,pos),unit=unitAt(s,pos);
    const elements=statusElements.flatMap(([status,element])=>unit?.status?.[status]?[element]:[]);
    const adjacent=neighbors(pos).map(q=>tileAt(s,q)).filter(isElement);
    const incoming=[...elements,...adjacent].find(e=>paintReaction(tile,e,unit));
    if(incoming) wave.push({pos,element:incoming});
  }
  return wave;
}
