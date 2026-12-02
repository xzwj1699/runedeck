import {expect,it} from 'vitest';
import {cardCatalog} from '../engine/cards/catalog';
import {applyCombatInput} from '../engine/combat/input';
import {createCombat} from '../engine/combat/state';
import {createRun} from '../engine/run/runState';
import {forgeSelectionSound,roomReceiptSound} from './forgeAudio';
import {defaultChoice} from './forgeView';
import {roomAction} from './roomActions';
import {approachSound,eventSounds} from './presentation';

it('auditions the actual resonance, skips duplicate selections, and chimes for the card committed by the forge',()=>{
  const run=createRun(9),start=defaultChoice();
  run.phase='forge';run.forgeUsed={fusion:false,imprint:false};run.act=2;run.gold=200;
  run.deck=['strike','guard','pull','shove'].map(id=>cardCatalog.get(id)!);
  const changed={...start,base:3,catalyst:2};
  expect(forgeSelectionSound(run,start,changed)).toBe('resonance');
  expect(forgeSelectionSound(run,changed,{...changed,refinement:'discount'})).toBeUndefined();
  const result=roomAction(run,{forgeConfirm:''},changed,null,()=>-1)!;
  expect(result.changed).toBe(true);
  expect(roomReceiptSound(run,result.receipt!)).toBe('resonance');
  const elevated=roomAction(run,{forgeConfirm:''},{...changed,mode:'mythic',base:2},null,()=>-1)!;
  expect(elevated.changed).toBe(true);
  expect(roomReceiptSound(run,elevated.receipt!)).toBe('mythic');
});

it('uses accepted charm, relic and resonance events once per batch and distinguishes approach from ordinary steps',()=>{
  const state=createCombat(8,{belt:['energy-stone'],relics:['ward-clasp']}),start=state.log.length;
  expect(applyCombatInput(state,{kind:'charm',slot:0,charmId:'energy-stone',pos:{...state.units[0].pos}})).toBe(true);
  const events=state.log.slice(start);
  expect(eventSounds([...events,...events])).toEqual(['charm','relic-ping']);
  expect(eventSounds([{kind:'resonance',detail:'twinned'},{kind:'resonance',detail:'twinned'}])).toEqual(['resonance']);
  expect(eventSounds([{kind:'discard-charm'},{kind:'free-step'}])).toEqual([]);
  expect(approachSound('step')).toBeUndefined();
  expect(approachSound('approach')).toBe('approach-step');
  expect(approachSound('undo-approach')).toBe('approach-undo');
});

it('recognizes a fatal event receipt outside combat',()=>{
  const run=createRun(12);run.phase='defeat';
  const title={zh:'结束',en:'Ended'};
  expect(roomReceiptSound(run,{kind:'event',room:'event',title,detail:title})).toBe('defeat');
});
