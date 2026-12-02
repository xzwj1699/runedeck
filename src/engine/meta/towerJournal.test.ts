import { it,expect } from 'vitest';
import { createRun,enterTower,retireTower } from '../run/runState';
import { beginAttempt,createProfile,observeRun,readProfile,writeProfile } from './profile';

it.each(['standard','daily'])('preserves the %s completion when retiring and only improves the separate tower record',mode=>{
  const p=createProfile(),run=createRun(8,'chronoblade',mode==='daily'?{daily:'20261202'}:{});
  beginAttempt(p,run);
  run.act=3;run.phase='victory';observeRun(p,run);
  const archived=writeProfile(p);
  expect(enterTower(run)).toBe(true);
  observeRun(p,run);
  expect(p.towerBest).toEqual({cycle:1,act:1,rooms:0});
  run.act=2;run.tower!.rooms=12;observeRun(p,run);
  expect(retireTower(run)).toBe(true);
  observeRun(p,run);
  const original=readProfile(archived);
  expect(p.history).toEqual(original.history);
  expect(p.dailyBest).toEqual(original.dailyBest);
  expect(p.ascension).toEqual(original.ascension);
  expect(readProfile(writeProfile(p)).towerBest).toEqual({cycle:1,act:2,rooms:12});
});
