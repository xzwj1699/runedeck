import { describe,expect,it,vi } from 'vitest';
import { codexEntries } from '../engine/meta/codex';
import { knownEntryKeys } from '../engine/meta/entryKeys';
import { puzzles } from '../engine/puzzles/catalog';
import { puzzleTitles } from '../engine/puzzles/titles';
import { featureNavigation,lazyFeature,screenFeatures } from './lazyFeature';
import { openingBattleKeys } from './openingBattleKeys';

function deferred<T>(){
  let accept!:(value:T)=>void,fail!:(error:Error)=>void;
  const promise=new Promise<T>((resolve,reject)=>{accept=resolve;fail=reject;});
  return {promise,accept,fail};
}

describe('loading optional game screens',()=>{
  it('imports only on first use and initializes a shared controller exactly once',async()=>{
    const controller={tab:'history'};
    const init=vi.fn(async()=>controller);
    const feature=lazyFeature(init);
    expect(init).not.toHaveBeenCalled();
    expect(feature.current).toBeUndefined();
    const first=feature.load();
    expect(feature.load()).toBe(first);
    expect(await first).toBe(controller);
    expect(feature.current).toBe(controller);
    expect(await feature.load()).toBe(controller);
    expect(init).toHaveBeenCalledTimes(1);
  });

  it('uses the latest navigation even when an earlier import settles last',async()=>{
    const first=deferred<string>(),second=deferred<string>(),enter=vi.fn(),notice=vi.fn();
    const book=lazyFeature(()=>first.promise),workshop=lazyFeature(()=>second.promise),nav=featureNavigation(notice);
    nav.open(book,enter);nav.open(workshop,enter);
    second.accept('workshop');await workshop.load();
    first.accept('journal');await book.load();
    expect(enter.mock.calls).toEqual([['workshop']]);
    nav.open(book,enter);
    expect(enter).toHaveBeenLastCalledWith('journal');
    expect(notice.mock.calls.flat()).toEqual(['loading','loading','ready','ready']);
  });

  it('cancels a pending visit and ignores its late error; reopening retries',async()=>{
    const request=deferred<string>();
    const init=vi.fn().mockReturnValueOnce(request.promise).mockResolvedValue('book');
    const feature=lazyFeature<string>(init),enter=vi.fn(),notice=vi.fn(),nav=featureNavigation(notice);
    nav.open(feature,enter);
    expect(nav.cancel()).toBe(true);
    const pending=feature.load();
    request.fail(new Error('offline'));
    await expect(pending).rejects.toThrow('offline');
    expect(enter).not.toHaveBeenCalled();
    expect(notice).toHaveBeenLastCalledWith('ready');
    nav.open(feature,enter);await feature.load();
    expect(enter.mock.calls).toEqual([['book']]);
  });

  it('keeps the screen unavailable until the recorder and input handler are both ready',async()=>{
    const rec=deferred<boolean>(),ui=deferred<boolean>(),redraw=vi.fn(),focus=vi.fn();
    const shelf=lazyFeature(()=>rec.promise),controls=lazyFeature(()=>ui.promise),screens=screenFeatures(redraw,focus);
    expect(screens.status([shelf,controls])).toBe('loading');
    ui.accept(true);await controls.load();
    expect(screens.status([shelf,controls])).toBe('loading');
    expect(redraw).not.toHaveBeenCalled();
    rec.accept(true);await shelf.load();await Promise.resolve();
    expect(redraw).toHaveBeenCalledTimes(1);expect(focus).toHaveBeenCalledTimes(1);
    expect(screens.status([shelf,controls])).toBeUndefined();
  });

  it('can abandon a slow or failed screen and never steals focus from the next one',async()=>{
    const a=deferred<boolean>(),b=deferred<boolean>();
    const slow=lazyFeature(()=>a.promise),needed=lazyFeature(()=>b.promise),ready=vi.fn(),redraw=vi.fn();
    const screens=screenFeatures(redraw,ready);
    screens.status([slow,needed]);screens.status([needed]);
    b.accept(true);await needed.load();await Promise.resolve();
    expect(ready).toHaveBeenCalledTimes(1);
    a.fail(new Error('cancelled'));
    await expect(slow.load()).rejects.toThrow();
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(screens.status([])).toBeUndefined();
  });

  it('keeps a failed screen stable until the user leaves and opens it again',async()=>{
    const first=deferred<string>(),load=vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue('screen');
    const feature=lazyFeature<string>(load),redraw=vi.fn(),ready=vi.fn(),screens=screenFeatures(redraw,ready);
    expect(screens.status([feature])).toBe('loading');
    first.fail(new Error('offline'));await expect(feature.load()).rejects.toThrow();
    expect(screens.status([feature])).toBe('failed');expect(load).toHaveBeenCalledTimes(1);
    expect(screens.status([])).toBeUndefined();expect(screens.status([feature])).toBe('loading');
    await feature.load();await Promise.resolve();
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it('validates discoveries and puzzle records with the same keys and names as the loaded collections',()=>{
    expect(knownEntryKeys).toEqual(new Set(codexEntries.map(e=>e.key)));
    expect(Object.values(puzzleTitles)).toEqual(puzzles.map(({id,name})=>({id,name})));
  });
});

describe('inputs as a combat screen becomes ready',()=>{
  const key=(key:string,shiftKey=false,repeat=false)=>({key,shiftKey,repeat});
  it('delivers the first card and confirmation in order once, including extended hand keys',()=>{
    const buffer=openingBattleKeys(),battle={},apply=vi.fn();
    for(const k of ['2','Tab','Enter','0','-','Backspace','F2'])expect(buffer.remember(battle,key(k,k==='Tab'))).toBe(true);
    expect(buffer.remember(battle,key('e',false,true))).toBe(true);
    buffer.flush(battle,apply);buffer.flush(battle,apply);
    expect(apply.mock.calls).toEqual([['2',false],['Tab',true],['Enter',false],['0',false],['-',false],['Backspace',false],['F2',false]]);
  });

  it('drops a queued End Turn if the user opens a dialog, goes home, or enters another fight',()=>{
    const buffer=openingBattleKeys(),battle={},next={},apply=vi.fn();
    buffer.remember(battle,key('e'));buffer.clear();buffer.flush(battle,apply);
    buffer.remember(battle,key('e'));buffer.flush(next,apply);
    buffer.remember(battle,key('e'));buffer.remember(next,key('1'));buffer.flush(next,apply);
    expect(apply.mock.calls).toEqual([['1',false]]);
    expect(buffer.remember(next,key('Tab'))).toBe(false);
    expect(buffer.remember(next,key('H'))).toBe(false);
  });
});
