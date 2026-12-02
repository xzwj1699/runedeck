import {describe,expect,it,vi} from 'vitest';
import {createRun,availableNodes} from '../engine/run/runState';
import {mapView} from './mapView';
import {centeredOffset} from './pageViewport';
import {createScreenTransition} from './screenTransition';

describe('centering a reachable floor',()=>{
  it('uses the button center relative to the scrollport, including any previous pan',()=>{
    expect(centeredOffset(400,430,40,50,600,1900)).toBe(500);
    expect(centeredOffset(90,50,20,0,260,600)).toBe(20);
  });
  it('clamps to scrollable bounds on short routes and on mobile',()=>{
    expect(centeredOffset(0,25,30,0,800,800)).toBe(0);
    expect(centeredOffset(0,975,50,0,400,1000)).toBe(600);
    expect(centeredOffset(0,150,20,0,800,390)).toBe(0);
  });
  it('marks exactly one legal middle branch from the opening through the boss floor',()=>{
    const run=createRun(2026);
    while(run.phase==='map'){
      const options=availableNodes(run).sort((a,b)=>a.lane-b.lane);
      if(!options.length) break;
      const middle=options[Math.floor((options.length-1)/2)];
      const view=mapView(run,'en');
      expect(view.match(/data-map-anchor/g)).toHaveLength(1);
      expect(view).toContain('data-node="'+middle.id+'" data-map-anchor');
      expect(view).toContain('Floor '+(middle.row+1)+' / 12');
      run.nodeId=middle.id;run.visited.push(middle.id);
    }
  });
});
describe('screen visits',()=>{
  it('resets on initial visit, node change and a fresh attempt at the same puzzle',()=>{
    const transition=createScreenTransition(),main={toggleAttribute:vi.fn()} as unknown as HTMLElement,run={},a={},b={};
    expect(transition(main,'map/a1',true,run)).toBe(true);
    expect(transition(main,'map/a1',false,run)).toBe(false);
    expect(transition(main,'map/a2',false,run)).toBe(true);
    expect(transition(main,'puzzle',false,a)).toBe(true);
    expect(transition(main,'puzzle',true,a)).toBe(false);
    expect(transition(main,'puzzle',true,b)).toBe(true);
  });
});
