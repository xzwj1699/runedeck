import { describe,it,expect } from 'vitest';
import { createCustomRun,exportCustom,importCustom } from '../engine/run/custom';
import { createRun } from '../engine/run/runState';
import { customSummary } from './customSetup';
import { titleView } from './titleView';
import { handHotkeys,handView } from './handView';

describe('自定义远征入口与公开规则',()=>{
  it('keeps the ordinary and custom resume controls independent in both languages',()=>{
    const custom=createCustomRun({seed:7,hero:'artificer',mutators:[]});
    expect(titleView('zh',undefined,undefined,custom)).toContain('data-custom-continue');
    expect(titleView('zh',undefined,undefined,custom)).not.toContain('data-continue');
    expect(titleView('en',createRun(7))).toContain('data-continue');
    expect(titleView('en',createRun(7))).not.toContain('data-custom-continue');
    expect(titleView('en')).toContain('Custom mode');
  });
  it('shares a starting setup with the actual hero, seed and chosen rules from an active custom run',()=>{
    const config={seed:7,hero:'artificer',mutators:['glass-cannon','endless-steps']} as const;
    const run=createCustomRun({...config,mutators:[...config.mutators]});
    const code=exportCustom({...config,mutators:[...config.mutators]});
    expect(customSummary(run,'zh')).toContain(code);
    expect(customSummary(run,'zh')).toContain('玻璃大炮');
    expect(importCustom(code)?.seed).toBe(run.seed);
    expect(customSummary(createRun(7),'zh')).toBe('');
  });
  it('gives every slot of an expanded eleven-card hand a unique Mac keyboard shortcut',()=>{
    const card=createRun(0).deck[0];
    const view=handView(Array(11).fill(card),5,'zh');
    expect(handHotkeys).toHaveLength(11);
    for(const key of handHotkeys) expect(view).toContain('<kbd>'+key+'</kbd>');
    expect(handHotkeys.slice(9)).toEqual(['0','-']);
  });
});
