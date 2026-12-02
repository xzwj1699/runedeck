import type { Card } from '../cards/types';
import { freeStepTargets } from '../combat/freeStep';
import { applyCombatInput, type CombatInput } from '../combat/input';
import { validTargets } from '../combat/resolver';
import { cloneCombat, type CombatState } from '../combat/state';
import { createPuzzleBattle, puzzles } from './catalog';

interface Path { input:CombatInput; previous?:Path }
interface Candidate { battle:CombatState; path?:Path; plays:number }

function actions(s:CombatState):CombatInput[] {
  const choices:CombatInput[]=[];
  for(const [index,card] of s.hand.entries())
    for(const pos of validTargets(s,index)) choices.push({kind:'play',index,cardId:card.id,pos});
  for(const pos of freeStepTargets(s)) choices.push({kind:'step',pos});
  choices.push({kind:'end'});
  return choices;
}
function sequence(path:Path):CombatInput[] {
  const moves:CombatInput[]=[];
  for(let tail:Path|undefined=path;tail;tail=tail.previous) moves.push(tail.input);
  return moves.reverse();
}

/** Intern exact card values locally, so order, imprints, mythic state and recycle stamps survive deduplication. */
function positionKeyer() {
  const references=new WeakMap<Card,number>(),values=new Map<string,number>();
  function cardKey(card:Card):number {
    const cached=references.get(card);
    if(cached!==undefined) return cached;
    const value=JSON.stringify(card);
    const id=values.get(value)??values.size;
    values.set(value,id);
    references.set(card,id);
    return id;
  }
  return (s:CombatState,plays:number)=>{
    // At the next input, history influences these authored positions only through the current turn's play count.
    return JSON.stringify({...s,turnStart:undefined,log:plays,hand:s.hand.map(cardKey),drawPile:s.drawPile.map(cardKey),
      discardPile:s.discardPile.map(cardKey)});
  };
}

/** Exhaustive breadth-first search of a single player turn. The real enemy phase can complete a turn-one victory. */
export function solvePuzzle(id:string):CombatInput[]|undefined {
  if(!puzzles.some(p=>p.id===id)) return;
  const start=createPuzzleBattle(id),positionKey=positionKeyer();
  let frontier:Candidate[]=[{battle:start,plays:0}];
  const visited=new Set<string>([positionKey(start,0)]);
  while(frontier.length) {
    const next:Candidate[]=[];
    for(const node of frontier) for(const input of actions(node.battle)) {
      const battle=cloneCombat(node.battle);
      if(!applyCombatInput(battle,input)) throw new Error('Public puzzle target rejected: '+id);
      const path={previous:node.path,input};
      if(battle.outcome==='victory' && battle.turn===1) return sequence(path);
      if(battle.outcome!=='active' || battle.turn!==1) continue;
      const plays=node.plays+Number(input.kind==='play'),key=positionKey(battle,plays);
      if(!visited.has(key)) {visited.add(key);next.push({battle,path,plays});}
    }
    frontier=next;
  }
}
