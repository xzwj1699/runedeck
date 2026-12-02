import {expect,it} from 'vitest';
import {applyCombatInput,type CombatInput} from '../combat/input';
import {startLesson} from '../tutorial/lesson';
import {checksum,stamp} from './fingerprint';
import {CHARM_RULES,CUSTOM_RULES,EARLY_CUSTOM_RULES,REPLAY_RULES,type BattleReplay} from './format';
import {appendReplay,createReplay,exportReplay,frameAt,importReplay} from './recording';

const step:CombatInput={kind:'approach',index:0,cardId:'shove',pos:{x:2,y:1}};
const undo:CombatInput={kind:'undo-approach'};
it('records a closed approach loop and replays the restored log before the next cast',()=>{
  const live=startLesson().battle,record=createReplay(live,1);
  const states=[structuredClone(live)];
  for(const action of [step,undo,step,{kind:'play',index:0,cardId:'shove',pos:{x:3,y:1}}] as const){
    expect(applyCombatInput(live,action)).toBe(true);
    expect(appendReplay(record,action,live)).toBe(true);
    states.push(structuredClone(live));
  }
  const replay=importReplay(exportReplay(record))!;
  expect(replay.actions).toHaveLength(4);
  expect(states[2]).toEqual(states[0]);
  for(const cursor of [4,1,2,3,0])expect(frameAt(replay,cursor)).toEqual(states[cursor]);
});
it.each([CHARM_RULES,EARLY_CUSTOM_RULES] as const)('upgrades a valid %s draft when a player first approaches',rules=>{
  const initial=startLesson().battle;
  if(rules===EARLY_CUSTOM_RULES){
    initial.custom=['endless-steps'];initial.turnStart!.position.custom=['endless-steps'];
  }
  const digest=stamp(initial).digest;
  const old:BattleReplay={version:1,rules,act:1,initial,actions:[],checks:[checksum([rules,1,digest])],
    final:{digest,turn:initial.turn,outcome:initial.outcome}};
  const draft=importReplay(exportReplay(old))!;
  expect(draft.rules).toBe(rules);
  const live=frameAt(draft,0);
  expect(applyCombatInput(live,step)).toBe(true);
  expect(appendReplay(draft,step,live)).toBe(true);
  expect(draft.rules).toBe(initial.custom?CUSTOM_RULES:REPLAY_RULES);
  expect(applyCombatInput(live,undo)).toBe(true);
  expect(appendReplay(draft,undo,live)).toBe(true);
  expect(frameAt(importReplay(exportReplay(draft))!,2)).toEqual(initial);
  expect(importReplay(exportReplay(old))?.rules).toBe(rules);
});
