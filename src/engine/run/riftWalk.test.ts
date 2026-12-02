import { expect, it } from 'vitest';
import { walkRift } from '../../../test-support/riftWalk';
import { importRun, shareRun } from './serialization';

it('walks 37 connected rooms from a starter deck to a recorded true ending using only player actions', () => {
  const rooms:string[] = [], keys:string[] = [];
  const run = walkRift(2654393344,(state,action)=>{
    if (action.kind==='enter') rooms.push(action.id);
    if (action.kind==='key' || action.kind==='open-rift') {
      expect(importRun(shareRun(state))).toEqual(state);
      if (action.kind==='key') keys.push(action.key);
    }
  });
  expect(run.phase).toBe('victory');
  expect(run.act).toBe(4);
  expect(keys.sort()).toEqual(['blue','gold','red']);
  expect(rooms).toEqual(run.visited);
  expect(new Set(rooms).size).toBe(37);
  expect(importRun(shareRun(run))).toEqual(run);
});
