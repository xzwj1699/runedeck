import {describe,expect,it,vi} from 'vitest';
import {createRun,enterRoom} from '../engine/run/runState';
import {createCustomRun} from '../engine/run/custom';
import {serializeRun} from '../engine/run/serialization';
import {canResume,createRunSlots,saveSummary} from './runSlots';
import {overwriteView,requestExpeditionStart} from './overwriteDialog';
import {titleView} from './titleView';

function memory() {
  const records=new Map<string,string>();
  const store={getItem:(key:string)=>records.get(key)??null,
    setItem:(key:string,value:string)=>{records.set(key,value);},removeItem:(key:string)=>{records.delete(key);}};
  return {records,store,slots:createRunSlots(()=>store)};
}
const standardKey='runedeck.run.v1',customKey='runedeck.custom.v1';

describe('expedition slots and title',()=>{
  it.each(['defeat','victory'] as const)('disables resume for both %s slots and clears only the requested ending',phase=>{
    const {slots,records}=memory(),standard=createRun(42);
    const custom=createCustomRun({seed:73,hero:'chronoblade',mutators:['field-kit']});
    standard.phase=phase;custom.phase=phase;
    slots.write(standard);slots.write(custom);records.set('runedeck.profile.v1','ledger');records.set('runedeck.replays.v1','shelf');
    expect(canResume(standard)).toBe(false);
    const title=titleView('zh',slots.read('standard'),undefined,slots.read('custom'));
    expect(title).not.toMatch(/data-(?:custom-)?continue/);
    slots.clearFinished(standard);
    expect(slots.read('standard')).toBeUndefined();
    expect(slots.read('custom')).toBe(custom);
    expect([...records.keys()]).toEqual([customKey,'runedeck.profile.v1','runedeck.replays.v1']);
    slots.clearFinished(custom);expect([...records.values()]).toEqual(['ledger','shelf']);
  });
  it('uses live combat health and localizes the summary of each independent active slot',()=>{
    const run=createRun(6);
    enterRoom(run,run.map[0].id);
    run.combat!.units.find(u=>u.kind==='hero')!.hp=17;
    expect(run.hp).toBe(64);
    expect(saveSummary(run,'zh')).toBe('阵纹剑士 · 第 1 幕 · 17/64 生命');
    expect(titleView('en',run)).toContain('Vanguard · Act 1 · 17/64 HP');
    const custom=createCustomRun({seed:2,hero:'elementalist',mutators:[]});custom.act=2;
    expect(titleView('zh',run,undefined,custom)).toContain(saveSummary(custom,'zh'));
  });
  it('preserves a replacement made in a second tab, even if that replacement also finished',()=>{
    const {slots,records}=memory(),old=createRun(7);old.phase='defeat';slots.write(old);
    const next=createRun(8);records.set(standardKey,serializeRun(next));
    slots.clearFinished(old);expect(slots.read('standard')?.seed).toBe(8);
    next.phase='victory';records.set(standardKey,serializeRun(next));
    slots.clearFinished(old);expect(slots.read('standard')?.phase).toBe('victory');
  });
  it('offers the saved expedition after an unsaved replacement returns to the title',()=>{
    const {store,slots,records}=memory(),old=createRun(72),next=createRun(2);
    slots.write(old);store.setItem=()=>{throw Error('Quota');};
    expect(()=>slots.write(next)).toThrow('Quota');
    slots.clearFinished(next);
    expect(slots.read('standard')).toBe(old);
    next.phase='defeat';
    expect(()=>slots.write(next)).toThrow('Quota');
    slots.clearFinished(next);
    expect(slots.read('standard')).toBe(old);
    expect(records.get(standardKey)).toBe(serializeRun(old));
  });
  it('does not retire a distinct unsaved attempt with the same seed and hero',()=>{
    const {store,slots,records}=memory(),old=createRun(73),retry=createRun(73);
    old.phase='victory';slots.write(old);
    store.setItem=()=>{throw Error('Quota');};
    retry.phase='defeat';expect(()=>slots.write(retry)).toThrow('Quota');
    slots.clearFinished(retry);
    expect(records.get(standardKey)).toBe(serializeRun(old));
    expect(slots.read('standard')).toBe(old);
  });
  it('can resume a tab-only expedition in an empty slot until its ending is dismissed',()=>{
    const {store,slots}=memory(),run=createRun(43);
    store.setItem=()=>{throw Error('Quota');};
    const remove=vi.spyOn(store,'removeItem');
    expect(()=>slots.write(run)).toThrow('Quota');
    slots.clearFinished(run);
    expect(slots.read('standard')).toBe(run);
    expect(titleView('zh',slots.read('standard'))).toContain('data-continue');
    run.phase='defeat';expect(()=>slots.write(run)).toThrow('Quota');
    slots.clearFinished(run);
    expect(slots.read('standard')).toBeUndefined();expect(remove).not.toHaveBeenCalled();
  });
  it('reads the durable map after a failed in-place change, then retires the finished owner',()=>{
    const {store,slots,records}=memory(),run=createRun(24);
    slots.write(run);
    const raw=records.get(standardKey);
    run.phase='victory';store.setItem=()=>{throw Error('Quota');};
    expect(()=>slots.write(run)).toThrow('Quota');
    const saved=slots.read('standard');
    expect(saved).not.toBe(run);expect(saved?.phase).toBe('map');
    expect(slots.read('standard')).toBe(saved);
    expect(records.get(standardKey)).toBe(raw);
    slots.clearFinished(run);
    expect(slots.read('standard')).toBeUndefined();expect(records.has(standardKey)).toBe(false);
  });
  it('preserves a cross-tab replacement after the old owner fails to persist its ending',()=>{
    const {store,slots,records}=memory(),old=createRun(2),next=createRun(4);
    slots.write(old);old.phase='defeat';store.setItem=()=>{throw Error('Quota');};
    expect(()=>slots.write(old)).toThrow('Quota');
    next.phase='victory';records.set(standardKey,serializeRun(next));
    slots.clearFinished(old);
    expect(slots.read('standard')).toEqual(next);
    expect(records.get(standardKey)).toBe(serializeRun(next));
  });
  it('requires a successful read-back to remove anything and can retry after storage recovers',()=>{
    const {store,slots,records}=memory(),run=createRun(25);
    run.phase='victory';slots.write(run);
    const read=vi.spyOn(store,'getItem').mockImplementationOnce(()=>{throw Error('Blocked');});
    const remove=vi.spyOn(store,'removeItem');
    expect(()=>slots.clearFinished(run)).toThrow('Blocked');
    expect(remove).not.toHaveBeenCalled();
    read.mockRestore();
    remove.mockImplementationOnce(()=>{throw Error('Read only');});
    expect(()=>slots.clearFinished(run)).toThrow('Read only');expect(records.has(standardKey)).toBe(true);
    expect(slots.read('standard')).toBe(run);
    slots.clearFinished(run);expect(slots.read('standard')).toBeUndefined();
  });
  it('can retire a migrated legacy ending without rewriting its original bytes',()=>{
    const {slots,records}=memory(),run=createRun(52);
    run.phase='defeat';
    const {ascension,belt,...legacy}=run;
    records.set(standardKey,JSON.stringify(legacy));
    const loaded=slots.read('standard')!;
    expect(loaded.ascension).toBe(ascension);expect(loaded.belt).toEqual(belt);
    slots.clearFinished(loaded);expect(records.size).toBe(0);
  });
});

describe('save replacement dialog',()=>{
  it('describes the exact save, offers an explicit keyboard decision and defaults to keeping it',()=>{
    const run=createRun(109,'chronoblade');run.act=2;
    const zh=overwriteView(run,'zh');
    expect(zh).toContain('role="alertdialog"');expect(zh).toContain(saveSummary(run,'zh'));
    expect(zh).toContain('种子 109');expect(zh).toMatch(/data-keep-save[^>]*autofocus/);
    expect(zh).toMatch(/data-replace-save[^>]*>覆盖并出发/);
    const custom=createCustomRun({seed:3,hero:'artificer',mutators:[]});
    expect(overwriteView(custom,'en')).toContain('Replace custom expedition?');
  });
  it('starts immediately from an empty or finished slot, with no browser interaction',()=>{
    const ready=vi.fn(),root={querySelector:vi.fn()} as unknown as HTMLElement;
    const run=createRun(9);run.phase='victory';
    requestExpeditionStart(root,()=>undefined,'zh',ready);
    requestExpeditionStart(root,()=>run,'en',ready);
    expect(ready).toHaveBeenCalledTimes(2);expect(root.querySelector).not.toHaveBeenCalled();
  });
});
