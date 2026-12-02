import {describe,expect,it,vi} from 'vitest';
import {claimKey,createRun,forgeElevate,forgeFuse,forgeImprint,rest,upgrade} from '../engine/run/runState';
import {captureRoomAction,roomClosureView} from './roomClosure';
import {createScreenTransition} from './screenTransition';
import {approachReadout} from './spatialView';

describe('room completion feedback',()=>{
  it('shows the actual capped healing and readable zero healing in both languages',()=>{
    const run=createRun(7);run.phase='campfire';run.hp=run.maxHp-2;
    const receipt=captureRoomAction(run,{kind:'rest'});rest(run);
    expect(roomClosureView(receipt(),run,'zh')).toContain('生命 62 → 64 / 64 (+2)');
    expect(roomClosureView(receipt(),run,'en')).toContain('View deck');
    run.phase='campfire';const again=captureRoomAction(run,{kind:'rest'});rest(run);
    expect(again().detail.en).toContain('(+0)');
  });
  it('reports the precise upgraded card and real free-card block enhancement',()=>{
    const run=createRun(7);run.phase='campfire';
    const i=run.deck.findIndex(c=>c.cost===0);
    const receipt=captureRoomAction(run,{kind:'upgrade',index:i});upgrade(run,i);
    expect(receipt().detail.zh).toContain(run.deck[i].name.zh+' · 额外获得 3 格挡');
    run.phase='campfire';const paid=captureRoomAction(run,{kind:'upgrade',index:0});upgrade(run,0);
    expect(paid().detail.en).toContain('Cost 1 → 0');
  });
  it('records the Gold Key count after the camp action',()=>{
    const run=createRun(7);run.phase='campfire';run.keys=['red'];
    const done=captureRoomAction(run,{kind:'gold'});claimKey(run,'gold');
    expect(done().detail.en).toContain('2/3');
    expect(roomClosureView(done(),run,'zh')).toContain('获得金钥匙');
  });
  it('retains the names and the resulting index even when the catalyst precedes the base',()=>{
    const run=createRun(7);run.phase='forge';run.act=2;run.forgeUsed={fusion:false,imprint:false};
    const done=captureRoomAction(run,{kind:'fuse',base:4,catalyst:0});
    forgeFuse(run,4,0);
    const r=done();
    expect(r.cardIndex).toBe(3);expect(r.detail.zh).toBe('裂地猛推 + 刻锋斩 → '+run.deck[3].name.zh);
    expect(roomClosureView(r,run,'zh')).toContain('铭刻 / 升华');
    const imprint=captureRoomAction(run,{kind:'imprint',index:3});forgeImprint(run,3,'SWIFT');
    expect(imprint().detail.zh).toContain('迅捷（');expect(imprint().detail.en).toContain('2/2');
    const myth=captureRoomAction(run,{kind:'mythic',index:3});forgeElevate(run,3);
    expect(roomClosureView(myth(),run,'en')).toContain('Mythic sigil slots 2/3');
    expect(roomClosureView(myth(),run,'en')).not.toContain('data-room-remaining');
  });
  it('only animates logical screen changes and suppresses manual or system reduced motion',()=>{
    const mark=vi.fn(),element={toggleAttribute:mark} as unknown as HTMLElement,navigate=createScreenTransition();
    for(const [key,reduced] of [['title',false],['map',false],['map',false],['shop',true],['shop',false],['map',false]] as const) navigate(element,key,reduced);
    expect(mark.mock.calls.map(c=>c[1])).toEqual([false,true,false,false,false,true]);
  });
});
describe('single contextual approach line',()=>{
  const c2={x:2,y:1},d2={x:3,y:1},b1={x:1,y:0},c1={x:2,y:0};
  const routes=[{step:c2,targets:[d2,c1]},{step:b1,targets:[c1]}];
  it('shows only the steps reaching the inspected enemy and retains each step’s actual destinations',()=>{
    expect(approachReadout(routes,{kind:'outside',pos:d2},'zh')).toBe('步移格 → 可命中目标 · C2 → D2');
    expect(approachReadout(routes,{kind:'step',pos:c2},'en')).toBe('Step → reachable foe · C2 → D2, C1');
    expect(approachReadout(routes,{kind:'outside',pos:{x:4,y:0}},'zh')).toBe('');
    expect(approachReadout(routes,undefined,'en')).toContain('B1 → C1');
  });
});
