import { describe,expect,it } from 'vitest';
import { applyCombatInput,type CombatInput } from '../engine/combat/input';
import { cloneCombat } from '../engine/combat/state';
import { createPuzzleBattle } from '../engine/puzzles/catalog';
import { solvePuzzle } from '../engine/puzzles/solver';
import { frameAt } from '../engine/replay/recording';
import { createReplayShelf, type RecordingContext } from './replayShelf';

function memory() {
  const rows=new Map<string,string>();
  return {
    getItem:(key:string)=>rows.get(key)??null,
    setItem:(key:string,value:string)=>{rows.set(key,value);},
    removeItem:(key:string)=>{rows.delete(key);},
  };
}

describe('local highlight shelf',()=>{
  it('reconnects a draft after refresh only when its combat matches, and archives the full encounter once',()=>{
    const store=memory(),ctx:RecordingContext={mode:'puzzle',key:'p02',act:1};
    let shelf=createReplayShelf(()=>store),state=createPuzzleBattle('p02');
    const start=cloneCombat(state);
    const route=solvePuzzle('p02')!;
    expect(route.length).toBe(2);
    const submit=(input:CombatInput)=>shelf.commit(ctx,state,input,()=>applyCombatInput(state,input));
    expect(submit(route[0])).toBe(true);
    shelf=createReplayShelf(()=>store);state=cloneCombat(state);
    expect(submit(route[1])).toBe(true);
    const restored=createReplayShelf(()=>store).list();
    expect(restored).toHaveLength(1);
    const record=restored[0].record;
    expect(restored[0].featured).toBe(true);
    expect(record.actions).toEqual(route);
    expect(frameAt(record,0)).toEqual(start);
    expect(frameAt(record,2)).toEqual(state);
    expect(store.getItem('runedeck.replay.draft.puzzle')).toBeNull();
  });

  it('preserves the other mode draft and rejects stale-room attachment after loading a different save',()=>{
    const store=memory(),shelf=createReplayShelf(()=>store),route=solvePuzzle('p02')!;
    const ctx:RecordingContext={mode:'expedition',key:'first',act:1};
    const initial=createPuzzleBattle('p02');
    shelf.commit(ctx,initial,route[0],()=>applyCombatInput(initial,route[0]));
    const snapshot=store.getItem('runedeck.replay.draft.expedition');
    const puzzle=createPuzzleBattle('p01'),hit=solvePuzzle('p01')![0];
    shelf.commit({mode:'puzzle',key:'p01',act:1},puzzle,hit,()=>applyCombatInput(puzzle,hit));
    expect(store.getItem('runedeck.replay.draft.expedition')).toBe(snapshot);
    const resumed=createReplayShelf(()=>store),fresh=createPuzzleBattle('p01');
    resumed.commit(ctx,fresh,hit,()=>applyCombatInput(fresh,hit));
    expect(resumed.list()[0].record.actions).toEqual([hit]);
  });

  it('retains five distinct recent highlights and ignores failed illegal actions',()=>{
    const store=memory(),shelf=createReplayShelf(()=>store);
    for(let i=1;i<=6;i++) {
      const key='p0'+i,state=createPuzzleBattle(key);
      const ctx:RecordingContext={mode:'puzzle',key,act:1};
      const wrong:CombatInput={kind:'play',index:0,cardId:'stale',pos:{x:0,y:0}};
      expect(shelf.commit(ctx,state,wrong,()=>applyCombatInput(state,wrong))).toBe(false);
      for(const input of solvePuzzle(key)!) shelf.commit(ctx,state,input,()=>applyCombatInput(state,input));
    }
    const stored=createReplayShelf(()=>store).list();
    expect(stored).toHaveLength(5);
    expect(stored.every(entry=>entry.featured && entry.record.final.outcome==='victory')).toBe(true);
    expect(stored.map(e=>e.record.initial.rng)).toEqual([6,5,4,3,2].map(i=>createPuzzleBattle('p0'+i).rng));
  });
  it('continues play and keeps an exportable in-memory battle when local storage is unavailable',()=>{
    const shelf=createReplayShelf(()=>{throw new Error('Storage unavailable');});
    const state=createPuzzleBattle('p01'),hit=solvePuzzle('p01')![0];
    expect(shelf.commit({mode:'puzzle',key:'p01',act:1},state,hit,()=>applyCombatInput(state,hit))).toBe(true);
    expect(state.outcome).toBe('victory');
    expect(shelf.unsaved()).toBe(true);
    expect(shelf.list()[0].record.actions).toEqual([hit]);
  });
});
