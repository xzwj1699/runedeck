import type { RunState } from '../engine/run/runState';
import { deserializeRun, serializeRun } from '../engine/run/serialization';
import { heroCatalog } from '../engine/heroes';
import type { Lang } from './i18n';

type Slot = 'standard' | 'custom';
export const expeditionSlot = (run:RunState):Slot => run.custom ? 'custom' : 'standard';
const keys = {standard:'runedeck.run.v1',custom:'runedeck.custom.v1'};
type ActiveRun = RunState & {phase:Exclude<RunState['phase'],'victory'|'defeat'>};

export function canResume(run?:RunState):run is ActiveRun {
  return !!run && run.phase!=='victory' && run.phase!=='defeat';
}

export function saveSummary(run:RunState,lang:Lang):string {
  const hero=run.combat?.units.find(unit=>unit.kind==='hero');
  const hp=(hero?.hp??run.hp)+'/'+(hero?.maxHp??run.maxHp);
  return heroCatalog[run.hero].name[lang]+' · '+(lang==='zh'?'第 '+run.act+' 幕 · '+hp+' 生命':'Act '+run.act+' · '+hp+' HP');
}

/** Prefer durable checkpoints on the title. An empty slot can keep its game in this tab. */
export function createRunSlots(storage:()=>Pick<Storage,'getItem'|'setItem'|'removeItem'>) {
  type Entry={raw:string|null;owner?:RunState;view?:RunState};
  const slots:Record<Slot,Entry>={standard:{raw:null},custom:{raw:null}};
  function load(slot:Slot,raw:string|null) {
    const run=raw ? deserializeRun(raw) : undefined;
    slots[slot]={raw,owner:run,view:run};
  }
  function read(slot:Slot) {
    try {
      const raw=storage().getItem(keys[slot]);
      if(raw!==slots[slot].raw) load(slot,raw);
    } catch { /* The last known checkpoint remains readable. */ }
    return slots[slot].view;
  }
  function write(run:RunState) {
    const slot=expeditionSlot(run),raw=serializeRun(run);
    try {
      storage().setItem(keys[slot],raw);
    } catch(error) {
      const entry=slots[slot];
      if(entry.raw===null) entry.view=run;
      else if(entry.view===run) {
        // A resumed checkpoint may have changed in place before the failed write.
        entry.owner=run;
        entry.view=deserializeRun(entry.raw);
      }
      throw error;
    }
    slots[slot]={raw,owner:run,view:run};
  }
  function clearFinished(expected:RunState) {
    const slot=expeditionSlot(expected);
    if(canResume(expected)) return;
    const entry=slots[slot];
    if(entry.raw===null && entry.view===expected) {
      slots[slot]={raw:null};
      return;
    }
    const store=storage(),raw=store.getItem(keys[slot]);
    if(raw!==entry.raw) {
      load(slot,raw);
      return;
    }
    if(raw!==null && (entry.owner===expected || entry.view===expected)) {
      store.removeItem(keys[slot]);
      slots[slot]={raw:null};
    }
  }
  return {read,write,clearFinished};
}
