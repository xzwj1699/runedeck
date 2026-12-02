import { damage, HEIGHT, samePos, unitAt, WIDTH } from '../../board';
import { setTerrain, tileAt } from '../../terrain';
import type { BoardState, Pos, Tile, Unit } from '../../types';
import type { CombatState } from '../state';

export const STAR_LASER_DAMAGE = 16;
export const STAR_REPLY_INTERVAL = 5;
export const STAR_REPLY_BLOCK = 6;
export const STAR_SEAL_HEAL = 6;
export const STAR_STRENGTH_CAP = 6;
const mirrorId = 'star-mirror';
const mirrorHp = 18;
const cells:Pos[] = Array.from({length:WIDTH*HEIGHT},(_,i)=>({x:i%WIDTH,y:Math.floor(i/WIDTH)}));

function ownedMirrors(state:BoardState,boss:Unit):Unit[] {
  return state.units.filter(u=>u.templateId===mirrorId && u.ownerId===boss.id);
}

export function astralMirrors(state:BoardState,boss:Unit):Unit[] {
  return ownedMirrors(state,boss).filter(u=>u.hp>0);
}

/** The endpoints are emitters. Every occupied square strictly between them takes the beam. */
function between(a:Pos,b:Pos):Pos[] {
  if(a.x!==b.x && a.y!==b.y) return [];
  const distance=Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
  const dx=Math.sign(b.x-a.x),dy=Math.sign(b.y-a.y);
  return Array.from({length:Math.max(0,distance-1)},(_,i)=>({x:a.x+(i+1)*dx,y:a.y+(i+1)*dy}));
}

export function laserTiles(state:BoardState,boss:Unit):Pos[] {
  if(boss.hp<=0) return [];
  const mirrors=astralMirrors(state,boss);
  return mirrors.length===2 ? between(mirrors[0].pos,mirrors[1].pos) : [];
}

export function sealTiles(boss:Unit):Pos[] {
  return boss.hp>0 && boss.phase===2 ? boss.seals?.map(p=>({...p})) ?? [] : [];
}

/** Compare the live beam before and after the entire action, including collisions or Chasm deaths. */
export function astralCut(state:BoardState,boss:Unit,before:readonly Pos[]):void {
  if(boss.hp>0 && before.length && !laserTiles(state,boss).length){
    state.log.push({kind:'boss',unitId:boss.id,detail:'cut-laser',from:{...before[0]},to:{...before[before.length-1]}});
  }
}

function emptyGround(state:BoardState):Pos[] {
  return cells.filter(p=>!unitAt(state,p) && tileAt(state,p)!=='CHASM');
}

function summonMirror(state:BoardState,boss:Unit,pos:Pos):void {
  const unit:Unit={
    id:boss.id+'-star-'+state.units.length,ownerId:boss.id,templateId:mirrorId,kind:'enemy',
    name:{zh:'星镜棋子',en:'Star Mirror'},pos:{...pos},hp:mirrorHp,maxHp:mirrorHp,block:0,
  };
  state.units.push(unit);
  state.log.push({kind:'summon',unitId:unit.id,targetId:boss.id,detail:mirrorId,to:{...pos}});
}

function placeMirrors(state:BoardState,boss:Unit):void {
  // A destroyed mirror stays broken. A crowded arena can delay a yet-unplaced mirror until a later turn.
  const placed=ownedMirrors(state,boss);
  if(placed.length>=2) return;
  const open=emptyGround(state),anchors=placed.length ? [placed[0].pos] : open;
  let best:Pos[]=[];
  let bestScore=-Infinity;
  for(const a of anchors) for(const b of open){
    if(samePos(a,b)) continue;
    const ray=between(a,b);
    // Prefer a long lane. Leave the Grandmaster outside it so the player can engineer a return hit.
    const score=ray.length ? WIDTH+ray.length-(ray.some(p=>samePos(p,boss.pos))?WIDTH:0) : 0;
    if(score>bestScore){bestScore=score;best=placed.length?[b]:[a,b];}
  }
  if(!best.length) best=open.slice(0,2-placed.length);
  for(const pos of best) summonMirror(state,boss,pos);
}

export function astralStart(state:CombatState,boss:Unit):void {
  if(boss.hp<=0) return;
  placeMirrors(state,boss);
  if(boss.phase===2 && !boss.seals?.length) astralPhase(state,boss);
  if(state.starRewardPending){
    delete state.starRewardPending;
    state.energy++;
    state.starPowerTurn=state.turn;
    state.log.push({kind:'boss',unitId:boss.id,detail:'star-power',amount:4});
  }
}

export function astralPhase(state:BoardState,boss:Unit):void {
  if(boss.hp<=0 || boss.seals?.length) return;
  const solid=cells.filter(p=>tileAt(state,p)!=='CHASM');
  const pool=[...solid,...cells.filter(p=>tileAt(state,p)==='CHASM')];
  const seals:Pos[]=[];
  for(const anchor of [{x:2,y:0},{x:2,y:2}]){
    const rank=(p:Pos)=>Number(tileAt(state,p)==='CHASM')*50+Number(!!unitAt(state,p))*10+Math.abs(p.x-anchor.x)+Math.abs(p.y-anchor.y);
    const pos=pool.filter(p=>!seals.some(s=>samePos(s,p))).sort((a,b)=>rank(a)-rank(b))[0];
    // On a completely flooded custom board the sanctum still leaves two claimable tiles.
    if(tileAt(state,pos)==='CHASM') setTerrain(state,pos,'NORMAL');
    seals.push({...pos});
    state.log.push({kind:'boss',unitId:boss.id,detail:'star-seal',to:{...pos}});
  }
  boss.seals=seals;
}

/** Echo and other repeated effects are still one physical card play. */
export function astralPlays(state:BoardState):number {
  let count=0;
  for(let i=state.log.length-1;i>=0 && state.log[i].kind!=='turn';i--){
    if(state.log[i].kind==='play') count++;
  }
  return count;
}

export function astralCard(state:BoardState,boss:Unit):void {
  if(boss.hp<=0) return;
  const count=astralPlays(state);
  if(!count || count%STAR_REPLY_INTERVAL) return;
  boss.block+=STAR_REPLY_BLOCK;
  state.log.push({kind:'boss',unitId:boss.id,detail:'grandmaster-reply',amount:count,to:{...boss.pos}});
  state.log.push({kind:'block',unitId:boss.id,amount:STAR_REPLY_BLOCK});
  const current=tileAt(state,boss.pos);
  const next:Tile=current==='RUNE_AMP'?'SHOCK':current==='SHOCK'?'FROST':'RUNE_AMP';
  setTerrain(state,boss.pos,next);
}

export function astralEnd(state:BoardState,boss:Unit):void {
  if(boss.hp<=0) return;
  const ray=laserTiles(state,boss);
  if(ray.length){
    state.log.push({kind:'boss',unitId:boss.id,detail:'star-laser',amount:STAR_LASER_DAMAGE,from:{...ray[0]},to:{...ray[ray.length-1]}});
    for(const pos of ray){
      const unit=unitAt(state,pos);
      if(unit) damage(state,unit,STAR_LASER_DAMAGE);
    }
  }
  if(boss.hp<=0) return;
  const seals=sealTiles(boss);
  if(!seals.length) return;
  const held=seals.map(p=>unitAt(state,p)).find(u=>u?.kind==='hero' || u?.kind==='construct');
  if(held){
    state.starRewardPending=true;
    state.log.push({kind:'boss',unitId:boss.id,targetId:held.id,detail:'claim-seal',to:{...held.pos}});
  }else{
    const before=boss.hp;
    boss.hp=Math.min(boss.maxHp,boss.hp+STAR_SEAL_HEAL);
    if((boss.strength??0)<STAR_STRENGTH_CAP) boss.strength=(boss.strength??0)+1;
    state.log.push({kind:'boss',unitId:boss.id,detail:'absorb-seal',amount:boss.hp-before});
  }
}
