import { inBounds, samePos } from '../board';
import type { BoardState, Pos, Unit } from '../types';

export function placeAfterimage(board:BoardState,pos:Pos):void {
  if(!inBounds(pos)) return;
  const images=(board.afterimages??[]).filter(p=>!samePos(p,pos));
  if(images.length===2) {
    const earliest=images.shift()!;
    board.log.push({kind:'afterimage',detail:'replace',from:{...earliest}});
  }
  images.push({...pos});
  board.afterimages=images;
  board.log.push({kind:'afterimage',detail:'place',to:{...pos}});
}

/** An actual voluntary move pays the hourglass once, even if terrain bounces the hero back. */
export function leaveMovementImage(board:BoardState,unit:Unit,from:Pos):void {
  if(!board.playerAction || unit.kind!=='hero' || !board.turn || board.hourglassTurn===board.turn ||
    !board.relics?.includes('refracting-hourglass')) return;
  board.hourglassTurn=board.turn;
  board.log.push({kind:'relic',detail:'refracting-hourglass',unitId:unit.id});
  placeAfterimage(board,from);
}
