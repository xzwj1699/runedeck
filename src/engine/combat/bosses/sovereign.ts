import { damage, HEIGHT, samePos, unitAt, WIDTH } from '../../board';
import { enterTerrain, neighbors, setTerrain, tileAt } from '../../terrain';
import type { BoardState, Direction, Pos, Tile, Unit } from '../../types';
import { remainingRiftDamage, riftCap, riftFloor } from './riftLaw';

export function sovereignForecast(state: BoardState, boss: Unit) {
  const turn=state.turn??1, second=boss.phase===2;
  const direction: Direction=second ? (turn%2 ? 'down' : 'left') : (turn%2 ? 'right' : 'up');
  const horizontal=direction==='right'||direction==='left';
  const stripIndex=(turn-1)%(horizontal?WIDTH:HEIGHT);
  const rewrite: Tile=second ? (turn%2?'SPIKE':'SHOCK') : (turn%2?'FROST':'FIRE');
  const strip=Array.from({length:horizontal?HEIGHT:WIDTH},(_,i)=>horizontal?{x:stripIndex,y:i}:{x:i,y:stripIndex});
  return {direction,strip,rewrite,anchor:boss.riftAnchor,claimed:boss.riftClaimTurn===turn,
    cap:riftCap(boss),remaining:remainingRiftDamage(state,boss),floor:riftFloor(boss,turn)};
}

export function sovereignStart(state: BoardState, boss: Unit): void {
  const guard=boss.phase===2?22:14;
  boss.block+=guard;
  state.log.push({kind:'block',unitId:boss.id,amount:guard});
  if (boss.riftClaimTurn === (state.turn ?? 1)-1) {
    delete boss.riftAnchor;
    state.log.push({kind:'boss',detail:'rift-unbound',unitId:boss.id});
    return;
  }
  const hero=state.units.find(u=>u.kind==='hero')!;
  const open=neighbors(hero.pos).filter(p=>!unitAt(state,p) && tileAt(state,p)!=='CHASM');
  const solid=open.filter(p=>!['FIRE','SPIKE','POISON'].includes(tileAt(state,p)));
  const options=solid.length ? solid : open;
  const anchor=options.length ? options[((state.turn??1)-1)%options.length] : hero.pos;
  boss.riftAnchor={...anchor};
  state.log.push({kind:'boss',detail:'rift-anchor',unitId:boss.id,to:{...anchor}});
}

export function claimRiftAnchor(state: BoardState, hero: Unit): void {
  if (hero.kind!=='hero' || hero.hp<=0) return;
  const boss=state.units.find(u=>u.templateId==='rift-sovereign' && u.hp>0);
  if (!boss?.riftAnchor || !samePos(hero.pos,boss.riftAnchor) || boss.riftClaimTurn===(state.turn??1)) return;
  boss.riftClaimTurn=state.turn??1;
  boss.block=0;
  state.log.push({kind:'boss',detail:'rift-lock',unitId:boss.id,to:{...hero.pos},amount:14});
  damage(state,boss,14,true,'mechanic');
}

const shift=(p:Pos,d:Direction):Pos=>({
  x:(p.x+(d==='right'?1:d==='left'?-1:0)+WIDTH)%WIDTH,
  y:(p.y+(d==='down'?1:d==='up'?-1:0)+HEIGHT)%HEIGHT,
});

export function sovereignEnd(state: BoardState, boss: Unit): void {
  const hero=state.units.find(u=>u.kind==='hero')!;
  claimRiftAnchor(state,hero);
  if (!boss.hp || boss.riftClaimTurn===(state.turn??1)) return;
  const {direction,strip,rewrite}=sovereignForecast(state,boss);
  const pieces=state.units.filter(u=>u.hp>0).map(unit=>({unit,from:{...unit.pos}}));
  state.log.push({kind:'boss',detail:'rift-shift',unitId:boss.id});
  // This is a permutation of all fifteen cells. Move all pieces first, then resolve landing terrain.
  for (const {unit,from} of pieces) {
    unit.pos=shift(from,direction);
    state.log.push({kind:'move',detail:'rift-shift',unitId:unit.id,from,to:{...unit.pos}});
  }
  for (const tile of strip) setTerrain(state,tile,rewrite);
  for (const {unit,from} of pieces) enterTerrain(state,unit,from);
}

export function sovereignPhase(state: BoardState, boss: Unit): void {
  boss.block+=22;
  state.log.push({kind:'boss',detail:'rift-phase',unitId:boss.id,amount:22});
  state.log.push({kind:'block',unitId:boss.id,amount:22});
}
