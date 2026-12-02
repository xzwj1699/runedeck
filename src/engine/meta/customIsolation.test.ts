import { describe,expect,it } from 'vitest';
import { createRun } from '../run/runState';
import { createCustomRun } from '../run/custom';
import { deserializeRun,shareRun,importRun } from '../run/serialization';
import { beginAttempt,createProfile,observeRun,writeProfile } from './profile';

describe('自定义远征的独立进度',()=>{
  it.each(['victory','defeat'] as const)('keeps even a zero-modifier custom %s out of ranked progress',phase=>{
    const run=createCustomRun({seed:42,hero:'chronoblade',mutators:[]});
    const profile=createProfile(),before=writeProfile(profile);
    beginAttempt(profile,run);
    run.phase=phase;
    const restored=importRun(shareRun(run))!;
    expect(restored.custom).toEqual([]);
    expect(observeRun(profile,restored)).toEqual([]);
    expect(writeProfile(profile)).toBe(before);
  });

  it('rejects an RD1 claiming daily and custom rules simultaneously',()=>{
    const daily=createRun(0,'vanguard',{daily:'20261202'});
    expect(deserializeRun(JSON.stringify(daily))).toBeDefined();
    expect(deserializeRun(JSON.stringify({...daily,custom:['glass-cannon']}))).toBeUndefined();
  });
});
