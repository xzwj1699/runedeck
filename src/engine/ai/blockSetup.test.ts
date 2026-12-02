import { expect,it } from 'vitest';
import { cardCatalog } from '../cards/catalog';
import { enemyCatalog,makeEnemy } from '../combat/enemies/catalog';
import { createCombat,getHero } from '../combat/state';
import { validTargets } from '../combat/resolver';
import { chooseCombatAction } from './tactics';

it('requires a known, playable shield attack before valuing Block as attack setup',()=>{
  const foe=makeEnemy(enemyCatalog.get('brute')!,{x:4,y:1});
  const combat=createCombat(5,{deck:[],enemies:[foe],maxFreeSteps:0});
  combat.hand=['guard','slam'].map(id=>cardCatalog.get(id)!);
  expect(validTargets(combat,1)).toEqual([]);
  expect(chooseCombatAction(combat)).toEqual({kind:'end',guarded:false});
  getHero(combat).pos={x:3,y:1};
  expect(validTargets(combat,1)).toEqual([{x:4,y:1}]);
  expect(chooseCombatAction(combat).kind).toBe('play');
});

it('saves a play against the Grandmaster when the extra energy would buy nothing',()=>{
  const foe=makeEnemy(enemyCatalog.get('astral-grandmaster')!,{x:3,y:1});
  const combat=createCombat(5,{deck:[],enemies:[foe],maxFreeSteps:0});
  combat.hand=[cardCatalog.get('measured-breath')!];
  expect(validTargets(combat,0)).toHaveLength(1);
  expect(chooseCombatAction(combat)).toEqual({kind:'end',guarded:false});
  combat.hand=[cardCatalog.get('iron-tide')!];
  expect(chooseCombatAction(combat).kind).toBe('play');
});
