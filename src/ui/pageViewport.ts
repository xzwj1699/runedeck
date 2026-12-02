import {createScreenTransition} from './screenTransition';
import './desktopViewport.css';

type Offset={left:number;top:number};
const scrollRegions=['.chart-scroll','[data-battle-sidebar]','.battle-readouts','.hand-cards','.card-keywords',
  '.room-content','.forge-controls','.forge-review','.forge-preview'] as const;

export function centeredOffset(current:number,start:number,size:number,viewStart:number,viewSize:number,extent:number):number {
  const center=current+start+size/2-viewStart-viewSize/2;
  return Math.max(0,Math.min(extent-viewSize,center));
}

function centerMap(chart:HTMLElement,reduced:boolean) {
  const anchor=chart.querySelector<HTMLElement>('[data-map-anchor]');
  if(!anchor) return;
  const node=anchor.getBoundingClientRect(),view=chart.getBoundingClientRect();
  const left=centeredOffset(chart.scrollLeft,node.left,node.width,view.left+chart.clientLeft,chart.clientWidth,chart.scrollWidth);
  const top=centeredOffset(chart.scrollTop,node.top,node.height,view.top+chart.clientTop,chart.clientHeight,chart.scrollHeight);
  if(!reduced){
    // For a late floor, reveal the choices immediately, then glide the remaining distance.
    const approach=(from:number,to:number)=>to+Math.max(-72,Math.min(72,from-to));
    chart.scrollTo({left:approach(chart.scrollLeft,left),top:approach(chart.scrollTop,top),behavior:'instant'});
  }
  chart.scrollTo({left,top,behavior:reduced?'instant':'smooth'});
}

/** Rendering replaces <main>, even for translations and dialogs. Carry its reading position only within one visit. */
export function createPageViewport(){
  const transition=createScreenTransition();
  let observer:ResizeObserver|undefined;
  history.scrollRestoration='manual';
  function capture(root:HTMLElement){
    observer?.disconnect();
    const offsets=new Map<string,Offset>();
    for(const selector of scrollRegions){
      const node=root.querySelector<HTMLElement>('main '+selector);
      if(node) offsets.set(selector,{left:node.scrollLeft,top:node.scrollTop});
    }
    return offsets;
  }
  function enter(main:HTMLElement,nodeId:string|null|undefined,visit:object|undefined,reduced:boolean){
    const lesson=main.querySelector<HTMLElement>('[data-tutorial-phase]')?.dataset.tutorialPhase;
    const result=main.querySelector<HTMLElement>('[data-ws-result],[data-puzzle-result]');
    const key=[main.dataset.screen,nodeId,lesson,result?.dataset.wsResult??result?.dataset.puzzleResult].join('/');
    const arrived=transition(main,key,reduced,visit);
    if(arrived) window.scrollTo({top:0,left:0,behavior:'instant'});
    const chart=main.querySelector<HTMLElement>('.chart-scroll');
    if(arrived){
      if(chart) centerMap(chart,reduced);
      main.querySelector<HTMLElement>('[data-map-anchor]')?.focus({preventScroll:true});
    }
    if(!chart) return arrived;
    let width=chart.clientWidth,height=chart.clientHeight;
    observer=new ResizeObserver(()=>{
      if(width===chart.clientWidth && height===chart.clientHeight) return;
      width=chart.clientWidth;height=chart.clientHeight;
      centerMap(chart,true);
    });
    observer.observe(chart);
    return arrived;
  }
  function restore(main:HTMLElement,offsets:Map<string,Offset>){
    for(const [selector,position] of offsets) main.querySelector<HTMLElement>(selector)?.scrollTo({...position,behavior:'instant'});
  }
  return {capture,enter,restore};
}
