import { cardCatalog } from '../cards/catalog';
import { elevateCard, fuseCards } from '../cards/fusion';
import { copyCard } from '../cards/types';
import { enemyCatalog, makeEnemy } from '../combat/enemies/catalog';
import { captureTurnStart } from '../combat/turnReset';
import { createCombat, type CombatState } from '../combat/state';
import { WIDTH, HEIGHT } from '../board';
import { heroCatalog } from '../heroes';
import type { Pos, Tile, Unit } from '../types';
import { lessons } from './lessons';
import { masters } from './masters';
import type { Inscription, Puzzle, Square } from './layout';
export type { Puzzle } from './layout';

export const puzzles:readonly Puzzle[]=[...lessons,...masters];
const byId=new Map(puzzles.map(p=>[p.id,p]));
const position=(square:Square):Pos=>({x:square.charCodeAt(0)-65,y:Number(square[1])-1});

function readCard(id:string) {
  const source=cardCatalog.get(id);
  if(!source) throw new Error('Unknown puzzle card: '+id);
  return copyCard(source);
}
function inscribe(card:Inscription) {
  if(typeof card==='string') return readCard(card);
  const fused=fuseCards(readCard(card.base),readCard(card.catalyst),card.refinement);
  return card.mythic?elevateCard(fused):fused;
}

/** Reconstruct the published position. Hand and reserve order are authored, with the next draw at the top. */
export function createPuzzleBattle(id:string):CombatState {
  const puzzle=byId.get(id);
  if(!puzzle) throw new RangeError('Unknown puzzle: '+id);
  const chosen=heroCatalog[puzzle.hero];
  const hero:Unit={id:'hero',templateId:chosen.id,kind:'hero',name:chosen.name,pos:position(puzzle.start),
    hp:chosen.maxHp,maxHp:chosen.maxHp,block:0};
  const foes=puzzle.enemies.map((piece,i)=>{
    const def=enemyCatalog.get(piece.species);
    if(!def) throw new Error('Unknown puzzle enemy: '+piece.species);
    const unit=makeEnemy(def,position(piece.at),piece.species+'-'+i);
    unit.hp=piece.hp;unit.maxHp=Math.max(unit.hp,unit.maxHp);unit.block=piece.block??0;
    if(piece.status) unit.status={...piece.status};
    return unit;
  });
  const tiles=Array<Tile>(WIDTH*HEIGHT).fill('NORMAL');
  for(const [square,tile] of Object.entries(puzzle.terrain??{})) {
    const p=position(square as Square);tiles[p.y*WIDTH+p.x]=tile;
  }
  const state=createCombat(Number(id.slice(1)),{hero,deck:[],tiles,enemies:foes,maxEnergy:puzzle.energy??3,relics:puzzle.relics??[]});
  state.hand=puzzle.hand.map(inscribe);
  state.drawPile=(puzzle.reserve??[]).map(inscribe).reverse();
  if(puzzle.marks) state.afterimages=puzzle.marks.map(position);
  captureTurnStart(state);
  return state;
}
