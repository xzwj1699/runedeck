import {describe,expect,it} from 'vitest';
import type {SearchResult} from '../engine/puzzles/search';
import {defaultWorkshop,verifyWorkshop,type WorkshopDesign} from '../engine/puzzles/workshop';
import {exportWorkshop} from '../engine/puzzles/workshopCode';
import {encodeShareCode} from '../engine/shareCode';
import {workshopModel} from './workshopModel';
import {workshopView} from './workshopView';

interface Task {design:WorkshopDesign;depth:number;done:(r:SearchResult)=>void;failed:()=>void;cancelled:boolean}
function setup(initial:string|null=null,deny=false) {
  let raw=initial,draws=0;
  const tasks:Task[]=[];
  const model=workshopModel({
    read:()=>raw,write:data=>{if(deny) throw new Error('Unavailable');raw=data;},updated:()=>{draws++;},
    verify:(design,depth,done,failed)=>{
      const task={design,depth,done,failed,cancelled:false};tasks.push(task);return ()=>{task.cancelled=true;};
    },
  });
  const finish=()=>{const task=tasks.at(-1)!;task.done(verifyWorkshop(task.design));};
  const view=(lang:'zh'|'en'='zh')=>workshopView(model.data,8,'raider','strike',lang);
  return {model,tasks,finish,view,raw:()=>raw,draws:()=>draws};
}
describe('workshop editing, verification and playtest UI',()=>{
  it('renders a fifteen-cell editor, the chosen enemy intent, hero, health, energy, hand, and keyboard controls in both languages',()=>{
    const lab=setup();lab.model.open();
    const zh=lab.view(),en=lab.view('en');
    expect(zh.match(/data-ws-cell="/g)).toHaveLength(15);expect(zh).toContain('残局工坊');
    expect(zh).toContain('data-ws-hp');expect(zh).toContain('data-ws-intent');expect(zh).toContain('data-ws-direction');
    expect(zh).toContain('data-ws-hero');expect(zh).toContain('data-ws-energy');
    expect(zh.match(/data-ws-remove-card="/g)).toHaveLength(2);
    expect(zh).toMatch(/data-ws-play disabled/);expect(zh).toMatch(/data-ws-export disabled/);
    expect(en).toContain('Tile settings');expect(en).toContain('Starting energy');
  });

  it('enables play and export only after the worker finds a solution, and invalidates both on a valid edit',()=>{
    const {model,tasks,finish,view}=setup();model.open();model.play();model.exportCode();
    expect(model.state()).toBeUndefined();expect(model.data.code).toBe('');
    model.verify();expect(model.data.status).toBe('checking');expect(tasks).toHaveLength(1);
    finish();expect(model.data.status).toBe('solved');expect(view()).toContain('data-ws-minimum="2"');
    model.exportCode();expect(model.data.code).toMatch(/^RP1:/);
    const draft={...model.data.design,energy:1};expect(model.edit(draft)).toBe(true);
    expect(model.data.code).toBe('');expect(model.data.status).toBe('draft');expect(view()).toMatch(/data-ws-play disabled/);
    expect(model.edit({...draft,energy:45})).toBe(false);expect(model.data.design.energy).toBe(1);
  });

  it('does not accept a late worker result after the draft changes or its screen closes',()=>{
    const {model,tasks}=setup();model.open();model.verify();
    const first=tasks[0];model.edit({...model.data.design,hand:[]});first.done(verifyWorkshop(first.design));
    expect(first.cancelled).toBe(true);expect(model.data.status).toBe('draft');
    model.verify();const second=tasks[1];model.leave();second.done(verifyWorkshop(second.design));
    expect(second.cancelled).toBe(true);expect(model.data.result).toBeUndefined();
  });

  it('separates an impossible layout from a resource cap, structural errors and worker exceptions',()=>{
    const {model,tasks,view,finish}=setup();model.open();
    const d=defaultWorkshop();model.edit({...d,hand:[]});model.verify();finish();
    expect(view()).toContain('data-ws-status="impossible"');
    model.verify();tasks.at(-1)!.done({status:'limit',explored:15});
    expect(view()).toContain('尚未判定是否有解');
    model.edit({...d,enemies:[]});model.verify();expect(model.data.status).toBe('invalid');
    model.edit(d);model.verify();tasks.at(-1)!.failed();expect(model.data.status).toBe('error');
  });

  it('deepens a capped import with a larger worker budget, remembers the verified tier and cancels stale work',()=>{
    const lab=setup();lab.model.open();const imported={...defaultWorkshop(),name:'深搜'};
    lab.model.data.code=exportWorkshop(imported,verifyWorkshop(imported))!;lab.model.importCode();
    const initial=lab.tasks.at(-1)!;expect(initial.depth).toBe(0);
    initial.done({status:'limit',explored:257});
    expect(lab.view()).toContain('data-ws-explored="257"');expect(lab.view()).toContain('data-ws-deepen');
    expect(lab.model.data.design.name).not.toBe('深搜');
    lab.model.deepen();expect(lab.tasks.at(-1)!.depth).toBe(1);lab.finish();
    expect(lab.model.data.design.name).toBe('深搜');expect(lab.model.state()).toBeDefined();
    const resumed=setup(lab.raw());resumed.model.open();expect(resumed.tasks[0].depth).toBe(1);
    resumed.model.cancelCheck();expect(resumed.tasks[0].cancelled).toBe(true);
    resumed.finish();expect(resumed.model.state()).toBeUndefined();
  });

  it('rejects bad imports in place, validates transferred designs independently, and starts the actual battle controls',()=>{
    const {model,finish,view}=setup();model.open();model.verify();finish();const original=model.data.design;
    model.data.code='RP1:bad!';model.importCode();expect(model.data.message).toBe('code');
    expect(model.data.design).toEqual(original);
    const d=defaultWorkshop();d.hand=[];
    model.data.code=encodeShareCode('RP1:',JSON.stringify(d));model.importCode();finish();
    expect(model.data.design).toEqual(original);expect(model.data.message).toBe('import-impossible');
    d.hand=['strike'];d.start=7;d.name='工坊 <剧本>';
    model.data.code=exportWorkshop(d,verifyWorkshop(d))!;model.importCode();
    expect(model.state()).toBeUndefined();finish();expect(model.state()!.hand[0].id).toBe('strike');
    expect(view()).toContain('data-card="0"');expect(view()).toContain('工坊 &lt;剧本&gt;');
    expect(model.commit({kind:'play',index:0,cardId:'strike',pos:{x:3,y:1}})).toBe(true);
    expect(model.pending()?.outcome).toBe('victory');expect(view()).toContain('class="grid"');model.acknowledge();
    expect(view()).toContain('data-ws-result="won"');expect(model.state()).toBeUndefined();
    expect(model.commit({kind:'end'})).toBe(false);model.editMode();expect(view()).toContain('data-ws-editor');
  });

  it('revalidates a stored design and independently reapplies accepted commands across refresh',()=>{
    const first=setup();first.model.open();first.model.verify();first.finish();first.model.play();
    expect(first.model.commit({kind:'step',pos:{x:2,y:1}})).toBe(true);
    const restored=setup(first.raw());restored.model.open();
    expect(restored.model.data.status).toBe('checking');expect(restored.model.state()).toBeUndefined();
    restored.finish();expect(restored.model.state()).toEqual(first.model.state());
    expect(restored.model.commit({kind:'play',index:0,cardId:'strike',pos:{x:3,y:1}})).toBe(true);
    const held=setup(restored.raw());held.model.open();held.finish();
    expect(held.model.pending()).toEqual(restored.model.pending());held.model.acknowledge();
    const done=setup(held.raw());done.model.open();done.finish();expect(done.model.pending()).toBeUndefined();
    expect(done.view()).toContain('data-ws-result="won"');
  });

  it('disregards forged local verification/invalid history and stays playable without persistent storage',()=>{
    const fail=setup(JSON.stringify({version:1,design:{...defaultWorkshop(),hand:[]},verified:true,actions:[]}));
    fail.model.open();fail.finish();expect(fail.model.state()).toBeUndefined();expect(fail.model.data.status).toBe('impossible');
    const stale=setup(JSON.stringify({version:1,design:defaultWorkshop(),verified:true,actions:[{kind:'step',pos:{x:4,y:2}}]}));
    stale.model.open();stale.finish();expect(stale.model.data.message).toBe('attempt');expect(stale.model.state()).toBeUndefined();
    const unavailable=setup('junk',true);unavailable.model.open();unavailable.model.verify();unavailable.finish();unavailable.model.play();
    expect(unavailable.model.data.message).toBe('save');expect(unavailable.model.state()).toBeDefined();
  });
});
