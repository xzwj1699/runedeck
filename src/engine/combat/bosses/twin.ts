import { damage, HEIGHT, samePos, step, toward, unitAt, WIDTH } from '../../board';
import { setTerrain, tileAt } from '../../terrain';
import type { BoardState, DamageType, Pos, Reaction, Text, Tile, Unit } from '../../types';

type Polarity = NonNullable<Unit['polarity']>;
const bossId = 'twin-crucible';
const opposite: Record<Polarity, Polarity> = { FIRE:'FROST', FROST:'FIRE' };
const coreNames: Record<Polarity, Text> = {
  FIRE:{zh:'赤阳炉核',en:'Solar Furnace Core'},
  FROST:{zh:'玄阴炉核',en:'Lunar Furnace Core'},
};
const distance = (a: Pos, b: Pos) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);

export function twinDamageMultiplier(_board: BoardState, unit: Unit, type: DamageType): number {
  if (unit.templateId !== bossId || !unit.polarity) return 1;
  if (type === 'melt') return 1.5;
  if (type !== 'fire' && type !== 'frost') return 1;
  const attackPolarity = type === 'fire' ? 'FIRE' : 'FROST';
  return attackPolarity === unit.polarity ? 0 : 1.5;
}

function spawnCell(board: BoardState, boss: Unit): Pos | undefined {
  const hero=board.units.find(u=>u.kind==='hero');
  let best: Pos | undefined, lowest=Infinity;
  for (let y=0;y<HEIGHT;y++) for (let x=0;x<WIDTH;x++) {
    const p={x,y};
    if (unitAt(board,p) || tileAt(board,p)==='CHASM') continue;
    // Prefer a playable push into the boss, then a nearby core over a hazardous or distant one.
    const immediate=hero && samePos(step(p,toward(hero.pos,p)),boss.pos);
    const hazard=['FIRE','SPIKE','POISON'].includes(tileAt(board,p));
    const score=distance(p,boss.pos)*12+(hero ? distance(hero.pos,p) : 0)+Number(hazard)*2-Number(!!immediate)*6;
    if (score<lowest) {lowest=score;best=p;}
  }
  return best;
}

export function twinStart(board: BoardState, boss: Unit): void {
  if (boss.templateId!==bossId || boss.hp<=0) return;
  const polarity: Polarity=(board.turn??1)%2===1 ? 'FIRE' : 'FROST';
  boss.polarity=polarity;
  boss.charge??=0;
  setTerrain(board,boss.pos,polarity);
  board.log.push({kind:'boss',detail:'crucible-polarity',unitId:boss.id,to:{...boss.pos}});
  const corePolarity=opposite[polarity];
  const existing=board.units.find(u=>u.templateId==='element-core' && u.ownerId===boss.id && u.hp>0);
  if (existing) {
    existing.polarity=corePolarity;
    existing.name=coreNames[corePolarity];
    return;
  }
  const pos=spawnCell(board,boss);
  if (!pos) return;
  const core: Unit={
    kind:'enemy',templateId:'element-core',id:boss.id+'-core-'+board.units.length,ownerId:boss.id,
    polarity:corePolarity,name:coreNames[corePolarity],pos,hp:12,maxHp:12,block:0,
  };
  board.units.push(core);
  board.log.push({kind:'summon',detail:core.templateId,unitId:core.id,targetId:boss.id,to:{...pos}});
}

export function twinEnd(board: BoardState, boss: Unit): void {
  if (boss.templateId!==bossId || boss.hp<=0) return;
  boss.charge=(boss.charge??0)+1;
  board.log.push({kind:'boss',detail:'crucible-charge',unitId:boss.id,amount:boss.charge});
  if (boss.charge<3) return;
  boss.charge=0;
  board.log.push({kind:'boss',detail:'crucible-eruption',unitId:boss.id,amount:18,to:{...boss.pos}});
  for (const unit of board.units) {
    if (unit===boss || (unit.templateId==='element-core' && unit.ownerId===boss.id)) continue;
    damage(board,unit,18,false,'mechanic');
  }
}

function overload(board: BoardState, boss: Unit): void {
  if (boss.hp<=0) return;
  boss.charge=0;
  board.log.push({kind:'boss',detail:'crucible-overload',unitId:boss.id,to:{...boss.pos},amount:22});
  for (const unit of board.units) if (unit.hp>0) unit.block=0;
  damage(board,boss,22,true,'mechanic');
}

/** Trigger from an actual reaction on this boss. Splash outside the reaction's origin cannot discharge it. */
export function twinReaction(board: BoardState, target: Unit | undefined, incoming: Tile, reaction: Reaction): void {
  if (target?.templateId!==bossId || !target.polarity) return;
  const counterMelt=reaction==='MELT' && incoming===opposite[target.polarity];
  const electric=incoming==='SHOCK' && reaction===(target.polarity==='FIRE' ? 'OVERLOAD' : 'SUPERCONDUCT');
  if (counterMelt || electric) overload(board,target);
}

/** Ordinary collision damage runs first. A core broken by this very impact still releases its charge. */
export function twinCollision(board: BoardState, moving: Unit, obstacle: Unit): void {
  const boss=moving.templateId===bossId ? moving : obstacle;
  const core=boss===moving ? obstacle : moving;
  if (boss.templateId!==bossId || !boss.polarity || core.templateId!=='element-core' ||
    core.ownerId!==boss.id || core.polarity!==opposite[boss.polarity]) return;
  core.hp=0;
  delete core.polarity;
  board.log.push({kind:'vanish',detail:'crucible-core-spent',unitId:core.id,targetId:boss.id,to:{...core.pos}});
  overload(board,boss);
}
