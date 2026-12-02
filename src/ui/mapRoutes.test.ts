import {describe,expect,it} from 'vitest';
import {generateMap} from '../engine/run/mapGen';
import {createRun,availableNodes} from '../engine/run/runState';
import {mapView} from './mapView';
import {traceRoutes} from './mapRoutes';

const graph=[
  {id:'start',next:['left','right']},
  {id:'left',next:['center','bypass']},{id:'right',next:['bypass']},
  {id:'center',next:['high','low']},{id:'bypass',next:['high','off']},
  {id:'high',next:['boss']},{id:'low',next:['boss']},{id:'off',next:['boss']},
  {id:'boss',next:[]},
];

describe('star-map route inspection',()=>{
  it('traces both directions transitively without crossing a side path at a shared merge',()=>{
    const {up,down}=traceRoutes(graph,'center');
    expect(up.nodes).toEqual(new Set(['start','left']));
    expect(up.edges).toEqual(new Set(['start>left','left>center']));
    expect(down.nodes).toEqual(new Set(['high','low','boss']));
    expect(down.edges).toEqual(new Set(['center>high','center>low','high>boss','low>boss']));
  });
  it('excludes a bypass linking an ancestor directly to a descendant',()=>{
    const nodes=[{id:'A',next:['B','C']},{id:'B',next:['C']},{id:'C',next:[]}];
    const path=traceRoutes(nodes,'B');
    expect(path.up.edges).toEqual(new Set(['A>B']));
    expect(path.down.edges).toEqual(new Set(['B>C']));
    expect(traceRoutes(nodes,'missing').up.nodes.size).toBe(0);
    expect(traceRoutes(nodes,'A').up.nodes.size).toBe(0);
    expect(traceRoutes(nodes,'C').down.edges.size).toBe(0);
  });
  it('matches a separate full-path oracle for every room on a real tower map',()=>{
    const map=generateMap(94,2,3);
    const expected=new Map(map.map(n=>[n.id,{up:new Set<string>(),down:new Set<string>()}]));
    const byId=new Map(map.map(n=>[n.id,n]));
    function visit(trail:string[]) {
      const tail=trail[trail.length-1];
      if(!byId.get(tail)!.next.length){
        for(let i=0;i<trail.length;i++){
          const result=expected.get(trail[i])!;
          for(let j=0;j<trail.length-1;j++) (j<i?result.up:result.down).add(trail[j]+'>'+trail[j+1]);
        }
      }
      for(const next of byId.get(tail)!.next) visit([...trail,next]);
    }
    visit([map[0].id]);
    for(const node of map){
      const actual=traceRoutes(map,node.id);
      expect(actual.up.edges).toEqual(expected.get(node.id)!.up);
      expect(actual.down.edges).toEqual(expected.get(node.id)!.down);
    }
  });
  it.each(['zh','en'] as const)('draws all eight room symbols, every directed edge, and only legal entry buttons (%s)',lang=>{
    const run=createRun(21);
    run.nodeId=run.map[0].id;run.visited.push(run.nodeId);
    const markup=mapView(run,lang),available=availableNodes(run);
    expect(markup.match(/data-legend-room=/g)).toHaveLength(8);
    expect(markup.match(/<button data-node=/g)).toHaveLength(available.length);
    expect(markup.match(/role="button" aria-disabled="true" tabindex="0"/g)).toHaveLength(run.map.length-available.length);
    for(const node of run.map) for(const id of node.next)
      expect(markup).toContain('data-from="'+node.id+'" data-to="'+id+'"');
    expect(markup).toContain(lang==='zh'?'仅查看':'Inspect only');
    expect(markup).toContain(lang==='zh'?'长按查看':'hold to inspect');
  });
});
