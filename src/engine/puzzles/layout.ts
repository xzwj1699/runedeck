import type { HeroId, Refinement } from '../cards/types';
import type { Status, Text, Tile } from '../types';

export type Square = `${'A'|'B'|'C'|'D'|'E'}${1|2|3}`;
export type Inscription = string | { base:string; catalyst:string; refinement?:Refinement; mythic?:boolean };
export interface Piece {
  species:string;
  at:Square;
  hp:number;
  block?:number;
  status?:Partial<Record<Status,number>>;
}
export interface Puzzle {
  id:string;
  name:Text;
  hint:Text;
  hero:HeroId;
  start:Square;
  enemies:Piece[];
  hand:Inscription[];
  reserve?:Inscription[];
  terrain?:Partial<Record<Square,Tile>>;
  energy?:number;
  relics?:string[];
  marks?:Square[];
}
export const words=(zh:string,en:string):Text=>({zh,en});
export const enemy=(at:Square,hp:number,species='raider',block=0):Piece=>({species,at,hp,block});
export const hybrid=(base:string,catalyst:string,mythic=false):Inscription=>({base,catalyst,mythic});
