import {afterEach,describe,expect,it,vi} from 'vitest';
import {applyCombatInput,type CombatInput} from '../engine/combat/input';
import {createCombat} from '../engine/combat/state';
import {createCharmControls,cycleCharmChoice} from './charmControls';
import type {Pos} from '../engine/types';

function table(){
  const state=createCombat(32);state.belt=['energy-stone','afterimage-stone','echo-stone'];
  const actions:CombatInput[]=[];
  const read={textContent:''},detail={hidden:true,textContent:''};
  const belt={dataset:{charmMode:'idle'},querySelector:()=>detail,querySelectorAll:()=>[]};
  const root={querySelectorAll:()=>[],querySelector:(s:string)=>s==='[data-charm-belt]'?belt:s==='.aim-readout'?read:null} as unknown as HTMLElement;
  const control=createCharmControls(root,{state:()=>state,lang:()=>'zh',resetAim:()=>control.clear(),commit:(i:CombatInput)=>{
    if(applyCombatInput(state,i))actions.push(i);control.clear();
  }});
  const key=(k:string)=>control.keyboard({key:k,preventDefault:vi.fn(),target:null} as unknown as KeyboardEvent);
  const click=(i:number)=>control.activate({dataset:{cell:String(i)},hasAttribute:()=>true} as unknown as HTMLButtonElement);
  return {state,control,key,click,read,actions,belt};
}
afterEach(()=>vi.unstubAllGlobals());
describe('charm selection and commit',()=>{
  it('uses C to browse without paying, arrows to choose, first Enter to preview and second Enter to commit the aimed square',()=>{
    vi.stubGlobal('Element',class {});
    const {key,belt,read,actions,state}=table();
    key('c');expect(belt.dataset.charmMode).toBe('browse');
    key('ArrowRight');expect(read.textContent).toContain('残影凝结石');
    key('Enter');expect(belt.dataset.charmMode).toBe('target');expect(read.textContent).toContain('剩余残影');
    key('ArrowRight');expect(actions).toHaveLength(0);
    key('Enter');expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({kind:'charm',slot:1,charmId:'afterimage-stone'});
    expect(state.afterimages).toEqual([(actions[0] as {pos:Pos}).pos]);
    expect(state.belt).toHaveLength(2);
  });
  it('quick-aims F3 and cancels without changing the hand, RNG or belt; slots wrap in both directions',()=>{
    vi.stubGlobal('Element',class {});
    const {key,state,read,actions}=table(),initial=JSON.stringify(state);
    key('F3');expect(read.textContent).toContain('待用回响');
    key('Escape');expect(actions).toEqual([]);expect(JSON.stringify(state)).toBe(initial);
    expect(cycleCharmChoice(0,-1,5)).toBe(4);expect(cycleCharmChoice(4,1,5)).toBe(0);
  });
  it('requires two clicks on the same target, even after switching squares, and discards a chosen physical slot',()=>{
    const {control,click,state,read,actions}=table();
    control.activate({dataset:{charmSlot:'1'}} as unknown as HTMLButtonElement);
    click(0);click(1);expect(state.belt).toHaveLength(3);expect(read.textContent).toContain('B1');
    click(1);expect(state.afterimages).toEqual([{x:1,y:0}]);
    control.activate({dataset:{charmDiscard:'1'}} as unknown as HTMLButtonElement);
    expect(actions[1]).toEqual({kind:'discard-charm',slot:1,charmId:'echo-stone'});
    expect(state.belt).toEqual(['energy-stone']);
  });
});
