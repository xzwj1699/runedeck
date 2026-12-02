import { cardCatalog } from '../cards/catalog';
import type { ResonanceId } from '../cards/resonances';
import { copyCard, type Card } from '../cards/types';
import { createCombat, type CombatState } from '../combat/state';
import { heroCatalog } from '../heroes';
import { createRun, enterRoom, forgeElevate, forgeFuse } from '../run/runState';
import type { Pos, Tile, Unit } from '../types';

const pos = (x:number,y:number):Pos => ({x,y});
const adjacent = pos(2,1), distant = pos(3,1), center = pos(1,1);
interface RecipeCase {
  materials: [string,string];
  aim: Pos;
  enemies: Pos[];
  conduit?: Pos[];
}

const cases: Record<ResonanceId,RecipeCase> = {
  'ember-impact': { materials:['shove','ember-script'], aim:adjacent, enemies:[adjacent,distant] },
  'frost-ram': { materials:['shove','rime-script'], aim:adjacent, enemies:[adjacent,distant] },
  'blink-blade': { materials:['dash','strike'], aim:pos(3,0), enemies:[distant] },
  'aegis-edge': { materials:['guard','strike'], aim:center, enemies:[adjacent] },
  'hook-execution': { materials:['pull','strike'], aim:distant, enemies:[distant] },
  'venom-flare': { materials:['ember-stitch','moss-thread'], aim:distant, enemies:[distant,pos(3,0)] },
  'storm-circuit': { materials:['copper-stitch','rime-stitch'], aim:distant, enemies:[distant,pos(4,0)], conduit:[pos(4,1),pos(4,0)] },
  'launch-rig': { materials:['hand-turret','rail-nudge'], aim:adjacent, enemies:[pos(4,2)] },
  overclock: { materials:['hand-turret','charge-key'], aim:adjacent, enemies:[pos(4,1)] },
  flow: { materials:['scribe','measured-breath'], aim:center, enemies:[distant] },
  'tidal-push': { materials:['red-skein','shear-wind'], aim:distant, enemies:[distant,pos(0,1)] },
  'shadow-step': { materials:['exchange','strike'], aim:adjacent, enemies:[adjacent] },
  twinned: { materials:['bench-shear','bench-shear'], aim:pos(0,1), enemies:[pos(0,1)] },
  colossus: { materials:['brace','avalanche'], aim:center, enemies:[distant] },
};

export const scriptedRecipes = Object.keys(cases) as ResonanceId[];

function material(id:string):Card {
  const source=cardCatalog.get(id);
  if (!source) throw new Error('Unknown material ' + id);
  return copyCard(source);
}

/** Craft via the same permanent deck transactions as an Ancient Forge, then deal the scripted opening hand. */
export function recipeEncounter(recipe:ResonanceId, mythic:boolean):CombatState {
  const { materials, enemies, conduit } = cases[recipe];
  const deck = materials.map(material);
  const hero = deck.find(c=>c.hero!=='neutral')?.hero;
  if (!hero || hero==='neutral') throw new Error('Expected one hero for recipe ' + recipe);
  const run = createRun(31,hero);
  run.act=2;
  run.map[0].type='forge';
  run.deck=deck;
  if (!enterRoom(run,run.map[0].id) || !forgeFuse(run,0,1,'power') || run.deck[0].resonance!==recipe) {
    throw new Error('Could not forge ' + recipe);
  }
  if (mythic && !forgeElevate(run,0)) throw new Error('Could not elevate ' + recipe);
  if (recipe==='flow') run.deck.push(material('measured-breath'),material('measured-breath'));
  const tiles=Array<Tile>(15).fill('NORMAL');
  for (const tile of conduit ?? []) tiles[tile.y*5+tile.x]='SHOCK';
  const foes:Unit[] = enemies.map((p,i)=>{
    const name={zh:'演练守卫',en:'Practice Guard'};
    return {id:'guard-'+i,templateId:'practice-guard',kind:'enemy',name,pos:{...p},hp:120,maxHp:120,block:0,
      intent:{name,kind:'area',direction:'left',range:2,amount:3}};
  });
  const actor:Unit={id:'hero',templateId:hero,kind:'hero',name:heroCatalog[hero].name,pos:{...center},
    hp:run.hp,maxHp:run.maxHp,block:0};
  return createCombat(100+scriptedRecipes.indexOf(recipe),{hero:actor,deck:run.deck,tiles,enemies:foes});
}

export interface CardAction { index:number; card:string; pos:Pos }

export function recipeAction(state:CombatState,recipe:ResonanceId,ordinal:number):CardAction|'end' {
  const setup=recipe==='flow' && ordinal < 2;
  if (!setup && ordinal > (recipe==='flow'?2:0)) return 'end';
  const index=state.hand.findIndex(card=>setup ? card.id==='measured-breath' : card.resonance===recipe);
  if (index<0) throw new Error('Missing dealt material for ' + recipe);
  return {index,card:state.hand[index].id,pos:{...(setup ? center : cases[recipe].aim)}};
}
