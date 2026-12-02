import type {MapNode} from '../engine/run/mapGen';
import './mapRoutes.css';

type Links=Pick<MapNode,'id'|'next'>;
const edgeKey=(from:string,to:string)=>from+'>'+to;

/** Traverse each direction separately. A shortcut from an ancestor to a descendant can bypass the inspected room. */
export function traceRoutes(nodes:readonly Links[],id:string) {
  const forward=new Map(nodes.map(n=>[n.id,n.next]));
  const reverse=new Map<string,string[]>(nodes.map(n=>[n.id,[]]));
  for(const node of nodes) for(const next of node.next) reverse.get(next)?.push(node.id);
  function walk(graph:Map<string,string[]>,upstream:boolean) {
    const seen=new Set<string>(),edges=new Set<string>();
    const pending=graph.has(id)?[id]:[];
    while(pending.length){
      const from=pending.pop()!;
      if(seen.has(from)) continue;
      seen.add(from);
      for(const to of graph.get(from)??[]){
        edges.add(upstream?edgeKey(to,from):edgeKey(from,to));
        if(!seen.has(to)) pending.push(to);
      }
    }
    seen.delete(id);
    return {nodes:seen,edges};
  }
  return {up:walk(reverse,true),down:walk(forward,false)};
}

const lookup=(el:EventTarget|null)=>el instanceof Element?el.closest<HTMLElement>('.chart-track [data-node]'):null;

function paint(chart:HTMLElement,id:string|undefined) {
  if(chart.dataset.inspected===id) return;
  const points=Array.from(chart.querySelectorAll<HTMLElement>('[data-node]'));
  const edges=Array.from(chart.querySelectorAll<SVGLineElement>('line[data-from][data-to]'));
  const graph=new Map(points.map(el=>[el.dataset.node!,{id:el.dataset.node!,next:[] as string[]}]));
  for(const el of edges) graph.get(el.dataset.from!)?.next.push(el.dataset.to!);
  const path=id?traceRoutes([...graph.values()],id):undefined;
  function mark(el:HTMLElement|SVGLineElement,route:string|undefined) {
    if(route) el.dataset.route=route;
    else delete el.dataset.route;
  }
  for(const el of points){
    const node=el.dataset.node!;
    mark(el,node===id?'focus':path?.up.nodes.has(node)?'up':path?.down.nodes.has(node)?'down':undefined);
  }
  for(const el of edges){
    const key=edgeKey(el.dataset.from!,el.dataset.to!);
    mark(el,path?.up.edges.has(key)?'up':path?.down.edges.has(key)?'down':undefined);
  }
  if(id) chart.dataset.inspected=id;
  else delete chart.dataset.inspected;
}

function browseNode(chart:HTMLElement,from:HTMLElement,key:string):HTMLElement|undefined {
  if(key==='Home') return chart.querySelector<HTMLElement>('[data-map-anchor]')??undefined;
  const nodes=Array.from(chart.querySelectorAll<HTMLElement>('[data-node]'));
  const row=Number(from.dataset.row),lane=Number(from.dataset.lane);
  if(key==='ArrowLeft'||key==='ArrowRight'){
    const nextRow=row+(key==='ArrowRight'?1:-1);
    return nodes.filter(el=>Number(el.dataset.row)===nextRow)
      .sort((a,b)=>Math.abs(Number(a.dataset.lane)-lane)-Math.abs(Number(b.dataset.lane)-lane))[0];
  }
  return nodes.find(el=>Number(el.dataset.row)===row && Number(el.dataset.lane)===lane+(key==='ArrowDown'?1:-1));
}

function focusInChart(chart:HTMLElement,node:HTMLElement) {
  node.focus({preventScroll:true});
  const tile=node.getBoundingClientRect(),rect=chart.getBoundingClientRect();
  // Pan only the chart. A cell at a boundary must still be readable under a narrow viewport.
  const shift=(start:number,end:number,lo:number,hi:number)=>Math.min(0,start-lo)+Math.max(0,end-hi);
  chart.scrollBy({left:shift(tile.left,tile.right,rect.left+6,rect.right-6),top:shift(tile.top,tile.bottom,rect.top+6,rect.bottom-6),behavior:'instant'});
}

export function bindMapRoutes(root:HTMLElement):void {
  function show(point:HTMLElement|null) {
    const chart=point?.closest<HTMLElement>('.chart-scroll');
    if(point && chart) paint(chart,point.dataset.node);
  }
  function restoreFocus(el:EventTarget|null) {
    const chart=lookup(el)?.closest<HTMLElement>('.chart-scroll');
    if(chart) paint(chart,chart.contains(document.activeElement)?lookup(document.activeElement)?.dataset.node:undefined);
  }
  root.addEventListener('focusin',e=>show(lookup(e.target)));
  root.addEventListener('focusout',e=>{
    if(!lookup(e.relatedTarget)){
      const chart=lookup(e.target)?.closest<HTMLElement>('.chart-scroll');
      if(chart) paint(chart,undefined);
    }
  });
  root.addEventListener('pointerover',e=>{if(e.pointerType==='mouse') show(lookup(e.target));});
  root.addEventListener('pointerout',e=>{if(e.pointerType==='mouse' && !lookup(e.relatedTarget)) restoreFocus(e.target);});
  root.addEventListener('keydown',e=>{
    const point=lookup(e.target),chart=point?.closest<HTMLElement>('.chart-scroll');
    if(!point || !chart || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if(e.key==='Enter'||e.key===' '){
      if(point.getAttribute('aria-disabled')==='true') e.preventDefault();
      return;
    }
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home'].includes(e.key)) return;
    e.preventDefault();
    const next=browseNode(chart,point,e.key);
    if(next) focusInChart(chart,next);
  });

  // A short tap on a reachable node still enters. Holding it inspects without committing the choice.
  let held:HTMLElement|undefined;
  let press:ReturnType<typeof setTimeout>|undefined;
  function cancelPress() {clearTimeout(press);press=undefined;}
  root.addEventListener('pointerdown',e=>{
    cancelPress();held=undefined;
    const point=lookup(e.target);
    if(e.pointerType!=='touch'||!point) return;
    if(point.getAttribute('aria-disabled')==='true') return;
    press=setTimeout(()=>{held=point;point.focus({preventScroll:true});show(point);},420);
  });
  root.addEventListener('pointerup',cancelPress);
  root.addEventListener('pointercancel',()=>{cancelPress();held=undefined;});
  root.addEventListener('contextmenu',e=>{if(lookup(e.target)) e.preventDefault();});
  root.addEventListener('click',e=>{
    const point=lookup(e.target);
    if(point && (point===held||point.getAttribute('aria-disabled')==='true')){
      point.focus({preventScroll:true});show(point);
      e.preventDefault();e.stopImmediatePropagation();
    }
    held=undefined;
  },true);
}
