import { imprintDeck } from '../cards/fusion';
import type { HeroId } from '../cards/types';
import { heroCatalog } from '../heroes';
import { PRNG } from '../prng';
import { relicPool } from '../relics/catalog';
import { decodeShareCode, encodeShareCode } from '../shareCode';
import { customRules, customizeMap, validCustomRules, type CustomRuleId } from './customRules';
import { createRun, type RunState } from './runState';

export { customRules, type CustomRuleId } from './customRules';
export interface CustomConfig {seed:number;hero:HeroId;mutators:CustomRuleId[]}

function canonical(value:unknown):CustomConfig|undefined {
  if(!value || typeof value!=='object' || Array.isArray(value))return;
  const fields=value as Record<string,unknown>,{seed,hero,mutators}=fields;
  if(Object.keys(fields).length!==3 || typeof seed!=='number' || !Number.isInteger(seed) || seed<0 || seed>0xffffffff ||
    typeof hero!=='string' || !Object.hasOwn(heroCatalog,hero) || !validCustomRules(mutators))return;
  return {seed,hero:hero as HeroId,mutators:customRules.map(r=>r.id).filter(id=>mutators.includes(id))};
}

export function exportCustom(config:CustomConfig):string {
  const normalized=canonical(config);
  if(!normalized)throw new RangeError('Invalid custom expedition');
  return encodeShareCode('RC1:',JSON.stringify(normalized));
}

export function importCustom(code:string):CustomConfig|undefined {
  if(typeof code!=='string' || code.length>4096)return;
  const json=decodeShareCode('RC1:',code,true);
  if(!json)return;
  try {return canonical(JSON.parse(json));} catch {return;}
}

export function createCustomRun(config:CustomConfig):RunState {
  const normalized=canonical(config);
  if(!normalized)throw new RangeError('Invalid custom expedition');
  const {seed,hero,mutators}=normalized;
  const run=createRun(seed,hero);
  run.custom=mutators;
  customizeMap(run.map,mutators);
  if(mutators.includes('opening-forge'))run.map[0].type='forge';
  if(mutators.includes('loaded-purse'))run.gold+=50;
  if(mutators.includes('field-kit'))run.belt=['aegis-stone','healing-dew'];
  if(mutators.includes('marked-blade'))imprintDeck(run.deck,0,'LEECH');
  if(mutators.includes('twin-heirlooms')) {
    const loot=new PRNG(seed^0x4058b94d).shuffle(relicPool('boss',run.relics));
    run.relics.push(...loot.slice(0,2).map(r=>r.id));
  }
  return run;
}
