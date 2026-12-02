import {describe,it,expect} from 'vitest';
import { eventCatalog,eventChoiceBlock,chooseEvent } from '../engine/run/events';
import { createRun,discardRunCharm,enterRoom } from '../engine/run/runState';
import { serializeRun,deserializeRun } from '../engine/run/serialization';
import { eventView } from './eventView';

describe.each(['garden','moth','shoal'])('event charm in %s',id=>{
  it.each([3,5])('explains a full %i-slot belt and derives availability from the committed discard',capacity=>{
    const run=createRun(42);run.map[0].type='event';
    expect(enterRoom(run,run.map[0].id)).toBe(true);run.eventId=id;
    if(capacity===5) run.relics.push('wide-belt');
    run.belt=Array.from({length:capacity},()=> 'energy-stone');
    const options=eventCatalog.get(id)!.choices,at=options.findIndex(c=>c.outcome.charm);
    const snapshot=serializeRun(run);
    expect(eventChoiceBlock(run,id,at)).toBe('full-belt');
    expect(chooseEvent(run,id,at)).toBe(false);
    expect(serializeRun(run)).toBe(snapshot);
    for(const lang of ['zh','en'] as const){
      const html=eventView(run,lang);
      expect(html).toContain('aria-describedby="event-belt-hint"');
      expect(html).toContain(lang==='zh'?'上方弃置 1 枚':'Discard one charm');
    }
    expect(discardRunCharm(run,capacity-1)).toBe(true);
    const resumed=deserializeRun(serializeRun(run))!;
    expect(eventChoiceBlock(resumed,id,at)).toBeUndefined();
    expect(eventView(resumed,'en')).not.toContain('event-belt-hint');
    expect(chooseEvent(resumed,id,at)).toBe(true);
    expect(resumed.belt?.at(-1)).toBe(options[at].outcome.charm);
  });
});
