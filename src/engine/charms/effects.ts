import { cells } from '../cards/range';
import { canUpgrade,upgradeCard } from '../cards/upgrade';
import { placeAfterimage } from '../combat/afterimageMarks';
import { chainAllowsCrossing } from '../combat/bosses/chain';
import { pulseConstructs } from '../combat/constructs';
import { drawCards,getHero,handCapacity,type CombatState } from '../combat/state';
import { addStatus,paintReaction,paintTile,setTerrain,tileAt } from '../elements';
import { damage,moveUnit,pull,push,samePos,unitAt } from '../grid';
import { PRNG } from '../prng';
import type { Pos } from '../types';
import type { CharmId } from './catalog';
import { crossTargets,meltWave,paintCross,stormRow,stormTargets } from './terrain';

interface CharmEffect {
  targets:(state:CombatState)=>Pos[];
  resolve:(state:CombatState,pos:Pos,power:(base:number)=>number)=>void;
}
const self=(when:(s:CombatState)=>boolean=()=>true)=>(s:CombatState)=>when(s)?[getHero(s).pos]:[];
const livingEnemies=(s:CombatState)=>s.units.filter(u=>u.hp>0 && u.kind==='enemy');
const enemies=(s:CombatState)=>livingEnemies(s).map(u=>u.pos);
const canDraw=(s:CombatState)=>s.hand.length<handCapacity(s) && (s.drawPile.length>0 || s.discardPile.some(c=>c.recycledTurn!==s.turn));
const ailments=['chill','burn','vulnerable','poison'] as const;

export const charmEffects:Record<CharmId,CharmEffect>={
  'tidal-stone':{
    targets:self(s=>livingEnemies(s).length>0),
    resolve(s,_,power) {
      const foes=livingEnemies(s).sort((a,b)=>b.pos.x-a.pos.x || a.pos.y-b.pos.y);
      for(const foe of foes) if(foe.hp>0) push(s,foe,'right',power(2));
    },
  },
  'blink-stone':{
    targets:s=>cells.filter(p=>!unitAt(s,p) && chainAllowsCrossing(s,getHero(s).pos,p)),
    resolve:(s,p)=>{moveUnit(s,getHero(s),p);},
  },
  'fire-flask':{targets:s=>crossTargets(s,'FIRE'),resolve:(s,p)=>paintCross(s,p,'FIRE',0)},
  'frost-flask':{targets:s=>crossTargets(s,'FROST'),resolve:(s,p)=>paintCross(s,p,'FROST',0)},
  'storm-net':{targets:stormTargets,resolve:(s,p,power)=>stormRow(s,p,power(5))},
  'venom-flask':{targets:s=>crossTargets(s,'POISON'),resolve:(s,p,power)=>paintCross(s,p,'POISON',power(2))},
  'echo-stone':{targets:self(s=>!s.charmEcho),resolve:s=>{s.charmEcho=true;}},
  'energy-stone':{targets:self(),resolve:(s,_,power)=>{s.energy+=power(2);}},
  'insight-stone':{targets:self(canDraw),resolve:(s,_,power)=>{drawCards(s,power(3));}},
  'aegis-stone':{
    targets:self(),
    resolve(s,_,power) {
      const hero=getHero(s),amount=power(16);
      hero.block+=amount;s.log.push({kind:'block',unitId:hero.id,amount});
    },
  },
  'sunder-stone':{
    targets:enemies,resolve(s,p,power) {const unit=unitAt(s,p)!;unit.block=0;addStatus(unit,'vulnerable',power(2));},
  },
  'stride-stone':{targets:self(),resolve:(s,_,power)=>{s.freeSteps+=power(2);}},
  'forge-stone':{
    targets:self(s=>s.hand.some(canUpgrade)),
    resolve(s,_,power) {
      const eligible=s.hand.flatMap((c,i)=>canUpgrade(c)?[i]:[]);
      const rng=new PRNG(s.rng);
      const count=Math.min(eligible.length,power(2));
      for(let i=0;i<count;i++) {
        const [index]=eligible.splice(rng.nextInt(eligible.length),1);
        s.hand[index]=upgradeCard(s.hand[index]);
      }
      s.rng=rng.getState();
    },
  },
  'overclock-stone':{
    targets:self(s=>s.units.some(u=>u.kind==='construct' && u.hp>0)),
    resolve(s,_,power) {
      for(const unit of s.units) if(unit.kind==='construct' && unit.hp>0) unit.charge=(unit.charge??0)+power(2);
      pulseConstructs(s,1);
    },
  },
  'afterimage-stone':{
    targets:s=>cells.filter(p=>{
      const unit=unitAt(s,p),last=s.afterimages?.at(-1);
      return (!unit || unit.kind==='hero') && (!last || !samePos(last,p));
    }),
    resolve:(s,p)=>placeAfterimage(s,p),
  },
  'healing-dew':{targets:self(s=>getHero(s).hp<getHero(s).maxHp),resolve:(s,_,power)=>{
    const hero=getHero(s);hero.hp=Math.min(hero.maxHp,hero.hp+power(12));
  }},
  'melt-stone':{
    targets:self(s=>meltWave(s).length>0),
    resolve(s) {
      // Read pairs before the chain begins, then recheck survivors. A new surface cannot start an endless chain.
      for(const {pos,element} of meltWave(s))
        if(paintReaction(tileAt(s,pos),element,unitAt(s,pos))) paintTile(s,pos,element);
    },
  },
  'hook-stone':{targets:enemies,resolve:(s,p,power)=>pull(s,unitAt(s,p)!,getHero(s).pos,power(2))},
  'spike-stone':{targets:s=>cells.filter(p=>tileAt(s,p)!=='SPIKE' || !!unitAt(s,p)),resolve:(s,p,power)=>{
    setTerrain(s,p,'SPIKE');const unit=unitAt(s,p);if(unit) damage(s,unit,power(5),true);
  }},
  'purify-stone':{
    targets:s=>s.units.filter(u=>u.hp>0 && u.kind!=='enemy' && ailments.some(k=>u.status?.[k])).map(u=>u.pos),
    resolve(s,p) {const unit=unitAt(s,p)!; for(const key of ailments) addStatus(unit,key,-(unit.status?.[key]??0));},
  },
};
