import { afterEach,describe,expect,it,vi } from 'vitest';
import { createTutorial } from './tutorial';
import type { Lang } from './i18n';

const root={querySelector:()=>null} as unknown as HTMLElement;
const button=(key:string)=>({dataset:{[key]:''}} as unknown as HTMLButtonElement);
const step={kind:'step',pos:{x:2,y:1}} as const;
const play={kind:'play',cardId:'shove',index:0,pos:{x:3,y:1}} as const;
function storage(){
  const values=new Map<string,string>([['runedeck.run.v1','normal run'],['runedeck.profile.v1','achievements'],['runedeck.puzzle.v1','separate puzzle']]);
  vi.stubGlobal('localStorage',{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v)});
  return values;
}
afterEach(()=>vi.unstubAllGlobals());

describe('tutorial invitation, forge and combat UI',()=>{
  it('allows skipping before playing and keeps the replay entry across refresh and language changes',()=>{
    storage();
    let lang:Lang='zh';
    const t=createTutorial(root,()=>lang,vi.fn());
    expect(t.entry()).toContain('30 秒实战教程');
    expect(t.entry()).toContain('data-dismiss-tutorial');
    t.dismiss();
    expect(t.state()).toBeUndefined();
    expect(t.entry()).not.toContain('data-dismiss-tutorial');
    lang='en';
    expect(createTutorial(root,()=>lang,vi.fn()).entry()).toContain('Replay tutorial');
    t.open();
    expect(t.view()).toContain('Step into range');
    expect(t.view()).toMatch(/data-cell="7"[^>]*data-tutorial-range[^>]*data-tutorial-approach/);
    expect(t.view()).toContain('Step here to reach the enemy');
    expect(t.view()).toContain('data-home');
  });
  it.each([false,true])('resumes each step independently and confirms an actual forged card with normal combat, swap=%s',swap=>{
    const saves=storage(),draw=vi.fn();
    let lang:Lang='zh';
    const reload=()=>createTutorial(root,()=>lang,draw);
    let t=reload();t.open();
    expect(t.commit(play)).toBe(false);
    expect(t.commit(step)).toBe(true);
    t.leave();t=reload();
    expect(t.entry()).toContain('继续实战教程');
    expect(t.view()).toContain('data-tutorial-step="2"');
    expect(t.view()).toContain('data-card="0"');
    expect(t.commit(play)).toBe(true);
    expect(t.state()).toBeUndefined();
    t=reload();expect(t.pending()?.outcome).toBe('victory');
    expect(t.view()).toContain('class="grid"');
    t.acknowledge();t=reload();expect(t.pending()).toBeUndefined();
    expect(t.view()).toContain('data-tutorial-forge');
    expect(t.view()).toContain('4 + 5 + 4 = 13');
    const before=t.view();
    if(swap){expect(t.click(button('tutorialSwap'))).toBe(true);expect(t.view()).not.toBe(before);}
    lang='en';expect(t.view()).toContain('Swap materials');
    expect(t.view()).toContain('Fuse and try it');
    expect(t.click(button('tutorialFuse'))).toBe(true);
    const card=t.state()!.hand[0];
    expect(card.fusedFrom).toEqual(swap?['ember-stitch','rime-stitch']:['rime-stitch','ember-stitch']);
    t=reload();
    expect(t.state()!.hand[0]).toEqual(card);
    expect(t.view()).toContain('data-tutorial-phase="fusion"');
    expect(t.commit({...play,cardId:card.id})).toBe(true);
    t=reload();t.open(true);
    expect(t.pending()).toBeDefined();t.acknowledge();
    expect(t.view()).toContain('data-tutorial-complete');
    expect(t.state()).toBeUndefined();
    t.leave();t.open();
    expect(t.view()).toContain('data-tutorial-phase="walk"');
    expect([...saves.entries()].filter(([key])=>key!=='runedeck.tutorial.v1')).toEqual([
      ['runedeck.run.v1','normal run'],['runedeck.profile.v1','achievements'],['runedeck.puzzle.v1','separate puzzle']]);
  });
  it('can retry after freely exploring, keeps the current step checkpoint and ignores unrelated controls',()=>{
    const s=storage();
    s.set('runedeck.tutorial.v1','{"v":1,"seen":true,"draft":"broken"}');
    const t=createTutorial(root,()=>'zh',vi.fn());t.open();
    expect(t.click(button('unknown'))).toBe(false);
    t.commit(step);t.commit({kind:'end'});
    expect(t.click(button('tutorialRetry'))).toBe(true);
    expect(t.view()).toContain('data-tutorial-phase="shove"');
    expect(t.state()?.turn).toBe(1);
    expect(t.click(button('tutorialSwap'))).toBe(false);
  });
  it('supports in-memory play when local storage cannot be opened or written',()=>{
    vi.stubGlobal('localStorage',{getItem(){throw Error('unavailable');},setItem(){throw Error('full');}});
    const t=createTutorial(root,()=>'en',vi.fn());
    t.open();expect(t.commit(step)).toBe(true);
    expect(t.view()).toContain('Push across the spikes');
  });
});
