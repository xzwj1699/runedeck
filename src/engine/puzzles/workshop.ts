import { cardCatalog } from '../cards/catalog';
import { copyCard,type HeroId } from '../cards/types';
import { beginBossTurn } from '../combat/bosses/rules';
import { enemyCatalog,makeEnemy } from '../combat/enemies/catalog';
import { createCombat, HAND_CAP, type CombatState } from '../combat/state';
import { captureTurnStart } from '../combat/turnReset';
import { heroCatalog } from '../heroes';
import { tileNames } from '../terrain';
import type { Direction,Pos,Tile,Unit } from '../types';
import { searchFirstTurn,type SearchBudget,type SearchResult } from './search';

export interface WorkshopEnemy {at:number;species:string;hp:number;intent:number;direction:Direction}
export interface WorkshopDesign {
  version:1; name:string; hero:HeroId; start:number; energy:number; tiles:Tile[]; enemies:WorkshopEnemy[]; hand:string[];
}
export const workshopBudgets:readonly SearchBudget[]=[1,2,4,8].map(scale=>({positions:6000*scale,transitions:65_000*scale}));
export const boardPos=(at:number):Pos=>({x:at%5,y:Math.floor(at/5)});
export const directions:Direction[]=['left','right','up','down'];
export function defaultWorkshop():WorkshopDesign {
  return {version:1,name:'隔步一斩',hero:'vanguard',start:6,energy:2,tiles:Array<Tile>(15).fill('NORMAL'),
    enemies:[{at:8,species:'raider',hp:7,intent:0,direction:'left'}],hand:['strike','guard']};
}

const object=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==='object' && !Array.isArray(v);
const number=(v:unknown,min:number,max:number):v is number=>typeof v==='number' && Number.isSafeInteger(v) && v>=min && v<=max;
export function validWorkshop(v:unknown,allowIncomplete=false):v is WorkshopDesign {
  if(!object(v) || Object.keys(v).length!==8 || v.version!==1 || typeof v.name!=='string' || v.name.length>60 ||
    (!allowIncomplete && !v.name.trim()) || typeof v.hero!=='string' || !Object.hasOwn(heroCatalog,v.hero) ||
    !number(v.start,0,14) || !number(v.energy,0,9) || !Array.isArray(v.tiles) || v.tiles.length!==15 ||
    !Array.from(v.tiles).every(tile=>typeof tile==='string' && Object.hasOwn(tileNames,tile)) ||
    !Array.isArray(v.hand) || v.hand.length>HAND_CAP || !Array.from(v.hand).every(id=>typeof id==='string' && cardCatalog.has(id)) ||
    !Array.isArray(v.enemies) || v.enemies.length>14 || (!allowIncomplete && !v.enemies.length)) return false;
  const occupied=new Set([v.start]);
  for(const piece of v.enemies) {
    if(!object(piece) || Object.keys(piece).length!==5 || !number(piece.at,0,14) || occupied.has(piece.at) ||
      typeof piece.species!=='string' || !number(piece.hp,1,999) || !directions.some(d=>d===piece.direction)) return false;
    const def=enemyCatalog.get(piece.species);
    if(!def || !number(piece.intent,0,def.pattern.length-1)) return false;
    occupied.add(piece.at);
  }
  return true;
}

/** The hand and enemy orders are authored. Boss opening laws see the chosen intent and use their normal hooks. */
export function createWorkshopBattle(design:WorkshopDesign):CombatState {
  if(!validWorkshop(design)) throw new RangeError('Invalid workshop design');
  const def=heroCatalog[design.hero];
  const hero:Unit={kind:'hero',id:'hero',templateId:def.id,name:def.name,pos:boardPos(design.start),hp:def.maxHp,maxHp:def.maxHp,block:0};
  const foes=design.enemies.map((piece,i)=>{
    const enemy=makeEnemy(enemyCatalog.get(piece.species)!,boardPos(piece.at),piece.species+'-'+i);
    enemy.maxHp=piece.hp;enemy.hp=piece.hp;
    // Install the chosen intent before generating any boss pieces or terrain.
    delete enemy.boss;
    return enemy;
  });
  const state=createCombat(0x525031,{hero,enemies:foes,tiles:design.tiles,deck:[],maxEnergy:design.energy});
  for(const [i,piece] of design.enemies.entries()) {
    const def=enemyCatalog.get(piece.species)!,unit=state.units[i+1];
    unit.intent={...def.pattern[piece.intent],direction:piece.direction};
    if(def.rank==='boss') unit.boss=true;
  }
  for(const unit of state.units.slice(1)) if(unit.boss) beginBossTurn(state,unit);
  state.hand=design.hand.map(id=>copyCard(cardCatalog.get(id)!));
  captureTurnStart(state);
  return state;
}

export function verifyWorkshop(design:WorkshopDesign,budget:SearchBudget=workshopBudgets[0]):SearchResult {
  return searchFirstTurn(createWorkshopBattle(design),budget);
}
