import { damage, HEIGHT, samePos, unitAt, WIDTH } from '../../board';
import { visitConduit } from '../../elements';
import { setTerrain, tileAt } from '../../terrain';
import type { BoardState, Pos, Tile, Unit } from '../../types';

export function loomNetwork(board: BoardState, boss: Unit): Pos[] {
  if (!boss.circuitNode || boss.hp <= 0 || tileAt(board,boss.pos)!=='SHOCK') return [];
  const powered: Pos[] = [];
  visitConduit(board,boss.pos,pos=>powered.push({ ...pos }));
  return powered;
}

/** Weave a row and a crossing column. The indicated junction is reachable from the player's approach. */
export function loomStart(board: BoardState, boss: Unit): void {
  if (boss.circuitNode) return;
  const hero = board.units.find(u=>u.kind==='hero')!;
  const alternate = (board.turn ?? 1) % 4 < 2 ? 0 : HEIGHT - 1;
  const candidates: Pos[] = [];
  for (let x=0;x<WIDTH;x++) for (const y of [alternate, HEIGHT-1-alternate, 1]) {
    const distance=Math.abs(x-hero.pos.x)+Math.abs(y-hero.pos.y);
    if (distance>=2 && distance<=4 && !samePos({x,y},boss.pos)) candidates.push({x,y});
  }
  // Choose the closest eligible junction to the loom, preferring the alternating bank on ties.
  candidates.sort((a,b)=>Math.abs(a.x-boss.pos.x)-Math.abs(b.x-boss.pos.x));
  const node=candidates[0];
  boss.circuitNode={ ...node };
  boss.charge=0;
  // The opening weave covers the whole board. Subsequent repairs preserve cuts away from its active lanes.
  if (board.turn===1) {
    for (let y=0;y<HEIGHT;y++) for (let x=0;x<WIDTH;x++) setTerrain(board,{x,y},'SHOCK');
  } else for (let x=0;x<WIDTH;x++) setTerrain(board,{x,y:boss.pos.y},'SHOCK');
  for (let y=0;y<HEIGHT;y++) setTerrain(board,{x:node.x,y},'SHOCK');
  if (boss.phase===2) {
    const wing=(node.x+2)%WIDTH;
    for (let y=0;y<HEIGHT;y++) setTerrain(board,{x:wing,y},'SHOCK');
  }
  board.log.push({kind:'boss',detail:'loom-node',unitId:boss.id,to:{...node}});
}

export function loomEnd(board: BoardState,boss: Unit): void {
  if (!boss.circuitNode || boss.interruptedTurn===board.turn) return;
  if (!boss.charge) {
    boss.charge=1;
    board.log.push({kind:'boss',detail:'loom-charge',unitId:boss.id,amount:1,to:{...boss.circuitNode}});
    return;
  }
  const amount=boss.phase===2?20:14;
  board.log.push({kind:'boss',detail:'loom-discharge',unitId:boss.id,amount,to:{...boss.circuitNode}});
  for (const p of loomNetwork(board,boss)) {
    const target=unitAt(board,p);
    if (target && target!==boss) damage(board,target,amount);
  }
  delete boss.circuitNode;
  boss.charge=0;
}

export function loomPaint(board: BoardState,pos: Pos,tile: Tile): void {
  if (!board.playerAction || (tile!=='FIRE' && tile!=='FROST')) return;
  for (const boss of board.units) {
    if (boss.templateId!=='voltaic-loom' || !boss.hp || !boss.circuitNode || !samePos(boss.circuitNode,pos)) continue;
    const amount=boss.phase===2?24:18;
    delete boss.circuitNode;
    delete boss.intent;
    boss.charge=0;
    boss.interruptedTurn=board.turn ?? 0;
    board.log.push({kind:'boss',detail:'loom-overload',unitId:boss.id,amount,to:{...pos}});
    damage(board,boss,amount,true,'mechanic');
  }
}
