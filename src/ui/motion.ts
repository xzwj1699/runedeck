import type { CombatState } from '../engine/combat/state';
import { reactionNames } from '../engine/elements';
import { WIDTH } from '../engine/grid';
import type { CombatEvent, Pos, Reaction, Unit } from '../engine/types';
import type { Lang } from './i18n';
import { impactArt } from './impactArt';
import { tokenArt } from './runes';
import './motion.css';

interface Point { x: number; y: number }
interface Cell extends Point { width: number; height: number }
type Piece = Pick<Unit, 'id' | 'templateId' | 'kind' | 'pos' | 'boss'>;
export interface MotionSnapshot {
  root: HTMLElement;
  units: Piece[];
  source?: Point;
}
export type CueKind = 'launch' | 'move' | 'impact' | 'burst' | 'damage' | 'block' | 'phase' | 'afterimage' | 'boss-death';
export interface Cue {
  kind: CueKind;
  pos: Pos;
  from?: Pos;
  id?: string;
  amount?: number;
  detail?: string;
}
const cellIndex = (pos: Pos) => pos.x + WIDTH * pos.y;
export const reduceMotion = (manual: boolean, system: boolean): boolean => manual || system;

function boardGeometry(root:HTMLElement):Map<number,Cell> {
  const cells = new Map<number, Cell>();
  for (const cell of root.querySelectorAll<HTMLElement>('[data-cell]')) {
    const rect = cell.getBoundingClientRect();
    cells.set(Number(cell.dataset.cell), { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
      width: rect.width, height: rect.height });
  }
  return cells;
}

export function captureMotion(root: HTMLElement, state: CombatState, handIndex?: number): MotionSnapshot {
  const hand = handIndex === undefined ? undefined : root.querySelector<HTMLElement>(`[data-card="${handIndex}"]`)?.getBoundingClientRect();
  return {
    root, source: hand && { x: hand.left + hand.width / 2, y: hand.top + hand.height / 2 },
    units: state.units.filter(u => u.hp > 0).map(({ id, templateId, kind, pos, boss }) => ({ id, templateId, kind, pos: { ...pos }, boss })),
  };
}

/** Resolve number positions at the exact event, even when the same piece moves again later in the play. */
export function motionCues(events: readonly CombatEvent[], units: readonly Piece[], reduced: boolean): Cue[] {
  if (reduced) return [];
  const positions = new Map(units.map(u => [u.id, u.pos]));
  const cues: Cue[] = [];
  for (const e of events) {
    if ((e.kind === 'move' || e.kind === 'summon') && e.unitId && e.to) positions.set(e.unitId,e.to);
    const pos = e.to ?? (e.kind==='afterimage' ? e.from : undefined) ?? (e.unitId ? positions.get(e.unitId) : undefined);
    if (!pos) continue;
    const common = { pos, id: e.unitId, amount: e.amount, detail: e.detail };
    if (e.kind === 'play') cues.push({ ...common, kind:'launch' });
    if (e.kind === 'move' && e.from) cues.push({ ...common, kind:'move', from:e.from });
    if (e.kind === 'collision') cues.push({ ...common, kind:'impact' });
    if (e.kind === 'reaction') cues.push({ ...common, kind:'burst' });
    if ((e.kind === 'block' || e.kind === 'damage') && e.amount) cues.push({ ...common, kind:e.kind });
    if (e.kind === 'afterimage') cues.push({...common,kind:'afterimage',from:e.from});
    if (e.kind === 'death' && units.some(u=>u.id===e.unitId && u.boss)) cues.push({...common,kind:'boss-death'});
    if (e.kind === 'phase') cues.push({ ...common, kind:'phase' });
  }
  return cues;
}

let cleanup: (() => void) | undefined;

export function cancelMotion(): void {
  cleanup?.();
  cleanup = undefined;
}

function place(parent: HTMLElement, css: string, p: Point): HTMLSpanElement {
  const el = document.createElement('span');
  el.className = css;
  el.style.left = p.x + 'px';
  el.style.top = p.y + 'px';
  parent.append(el);
  return el;
}

const transform = (x: number, y: number, extra = '') => `translate(-50%, -50%) translate(${x}px, ${y}px) ${extra}`;

function launch(layer: HTMLElement, start: Point, end: Point, delay: number): void {
  const rune = place(layer,'motion-launch',start);
  rune.innerHTML = '<svg viewBox="0 0 24 32" aria-hidden="true"><path fill="none" stroke="currentColor" d="m12 3 8 13-8 13-8-13Zm0 5v16m-5-8h10"/><path fill="currentColor" d="m12 11 3 5-3 5-3-5Z"/></svg>';
  const dx = end.x - start.x, dy = end.y - start.y;
  rune.animate([
    { transform: transform(0,0,'rotate(-18deg) scale(.5)'), opacity:0.2 },
    { transform: transform(dx*.5,dy*.5-Math.min(90,Math.abs(dy)*.3+18),'rotate(12deg) scale(1.1)'), opacity:1, offset:.48 },
    { transform: transform(dx,dy,'rotate(36deg) scale(.3)'), opacity:0 },
  ], { delay, duration:240, fill:'both', easing:'cubic-bezier(.2,.65,.36,1)' });
}

function slide(layer: HTMLElement, snapshot: MotionSnapshot & {cells:Map<number,Cell>}, unit: Piece, route: Cue[], delay: number,
  duration: number, hidden: HTMLElement[]): void {
  const origin = snapshot.cells.get(cellIndex(route[0].from!));
  if (!origin) return;
  const ghost = place(layer,'motion-piece',origin);
  const width = Math.min(origin.width * .76,origin.height * .86);
  ghost.style.width = width + 'px';
  ghost.innerHTML = tokenArt(unit.templateId,unit.kind === 'hero');
  const final = [...snapshot.root.querySelectorAll<HTMLElement>('[data-unit]')].find(el=>el.dataset.unit === unit.id);
  if (final) { final.classList.add('motion-in-transit'); hidden.push(final); }
  const frames: Keyframe[] = [{ transform:transform(0,0) }];
  let previous: Point = origin;
  for (const hop of route) {
    const end = snapshot.cells.get(cellIndex(hop.pos));
    if (!end) continue;
    const dx = end.x-origin.x, dy = end.y-origin.y;
    frames.push({ transform:transform(dx+(end.x-previous.x)*.04,dy+(end.y-previous.y)*.04,'scale(1.04,.97)') },
      { transform:transform(dx,dy) });
    previous = end;
  }
  const animation = ghost.animate(frames,{ delay, duration, fill:'both', easing:'ease-out' });
  animation.onfinish = () => { final?.classList.remove('motion-in-transit'); ghost.remove(); };
}

function imprint(layer:HTMLElement,pos:Point,detail:string|undefined,delay:number):void {
  const art=impactArt(detail);
  if(!art) return;
  const mark=place(layer,'motion-imprint',pos);
  mark.style.setProperty('--impact-delay',delay+'ms');
  mark.innerHTML=art;
}

function burst(layer: HTMLElement, pos: Point, color: string, delay: number, count: number): void {
  const seal = place(layer,'motion-burst',pos);
  seal.style.color = color;
  seal.style.animationDelay = delay + 'ms';
  for (let i = 0; i < count; i++) {
    const spark = place(layer,'motion-spark',pos);
    const angle = 2*Math.PI*i/count + Math.PI/8;
    const reach = 18 + (i%3)*8;
    spark.style.cssText += `;--sx:${Math.cos(angle)*reach}px;--sy:${Math.sin(angle)*reach}px;--angle:${angle}rad;color:${color};animation-delay:${delay}ms`;
  }
}

export function playMotion(snapshot: MotionSnapshot, events: readonly CombatEvent[], lang: Lang, manualReduced: boolean, mode:'normal'|'beat'|'final'='normal', paintSettled?:()=>void): void {
  cancelMotion();
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cues = motionCues(events,snapshot.units,reduceMotion(manualReduced,media.matches));
  // The caller retains the arena and grid nodes. Patch their contents before measuring reflowed impact cells
  // and hiding the actual arriving piece behind its in-flight double.
  paintSettled?.();
  if (!cues.length) return;
  // The non-modal entrance card can collapse and mobile targeting can reflow the board.
  // Present impacts on the newly rendered cells while retaining the original hand and unit positions.
  const layout={...snapshot,cells:boardGeometry(snapshot.root)};
  if (!layout.cells.size) return;
  const layer = document.createElement('div');
  layer.className = 'motion-layer';
  layer.setAttribute('data-motion-mode',mode);
  layer.setAttribute('aria-hidden','true');
  layer.inert = true;
  (snapshot.root.closest('dialog') ?? document.body).append(layer);
  const hidden: HTMLElement[] = [];
  const animations: Animation[] = [];
  const arena = snapshot.root.querySelector<HTMLElement>('.arena');
  const windowMs=mode==='beat'?60:mode==='final'?170:360;
  const beat = Math.min(58,windowMs / cues.length);
  const lead = cues[0].kind === 'launch' ? mode==='final'?75:132 : 0;
  const routes = new Map<string,{cues:Cue[];first:number;last:number}>();
  const offsets = new Map<number,number>();
  cues.forEach((cue,i)=>{
    const p = layout.cells.get(cellIndex(cue.pos));
    if (!p) return;
    const delay = cue.kind === 'launch' ? 0 : lead + beat*i;
    if (cue.kind === 'launch') { if (snapshot.source) launch(layer,snapshot.source,p,delay); return; }
    if (cue.kind === 'move' && cue.id) {
      const route = routes.get(cue.id);
      if (route) { route.cues.push(cue); route.last = i; }
      else routes.set(cue.id,{cues:[cue],first:i,last:i});
      return;
    }
    if(cue.kind==='boss-death'){
      const piece=snapshot.units.find(u=>u.id===cue.id);
      if(piece){
        const shards=place(layer,'motion-boss-shards',p);
        shards.setAttribute('data-boss-shatter',piece.templateId);
        shards.style.width=Math.min(layout.cells.get(cellIndex(cue.pos))!.width*.75,92)+'px';
        shards.style.setProperty('--impact-delay',delay+'ms');
        for(let i=0;i<4;i++){
          const shard=document.createElement('i');
          shard.innerHTML=tokenArt(piece.templateId,false);
          shards.append(shard);
        }
      }
      burst(layer,p,'#ffe5a4',delay,12);
      return;
    }
    if (cue.kind === 'impact') {
      imprint(layer,p,cue.detail,delay);
      if (arena && cue.detail === 'wall') animations.push(arena.animate([
        { transform:'translateX(0)' },{ transform:'translateX(-4px)' },{ transform:'translateX(3px)' },
        { transform:'translateX(-1px)' },{ transform:'translateX(0)' },
      ],{ delay,duration:170 }));
      return;
    }
    if (cue.kind === 'burst') imprint(layer,p,cue.detail,delay);
    if (cue.kind === 'phase') burst(layer,p,'#e8c5ff',delay,10);
    if(cue.kind==='afterimage'){
      const from=cue.from && layout.cells.get(cellIndex(cue.from));
      if(from){
        const dx=p.x-from.x,dy=p.y-from.y;
        const trace=place(layer,'afterimage-trace',from);
        trace.style.width=Math.hypot(dx,dy)+'px';
        trace.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
        trace.style.animationDelay=delay+'ms';
      }
      if(cue.detail!=='miss') burst(layer,p,'#a3e4d2',delay,4);
      return;
    }
    const labels = {
      damage: '−' + cue.amount, block:'◇ +' + cue.amount,
      phase: lang === 'zh' ? '第二阶段' : 'Phase II',
      burst: reactionNames[cue.detail as Reaction]?.[lang] ?? '',
    };
    const label = cue.kind === 'move' ? '' : labels[cue.kind];
    if (!label) return;
    const key = cellIndex(cue.pos), n = offsets.get(key) ?? 0;
    offsets.set(key,n+1);
    const float = place(layer,'motion-float motion-' + cue.kind,{ x:p.x+(n%2)*10,y:p.y-8-(n%3)*12 });
    float.textContent = label;
    float.style.animationDelay = delay+'ms';
  });
  for (const [id,route] of routes) {
    const unit = snapshot.units.find(u => u.id === id);
    if (unit) slide(layer,layout,unit,route.cues,lead+route.first*beat,160+(route.last-route.first)*beat,hidden);
  }
  const lifetime=mode==='beat'?250:mode==='final'?665:lead+360+720;
  const timer = window.setTimeout(cancelMotion,lifetime);
  cleanup = () => {
    window.clearTimeout(timer);
    media.removeEventListener('change',cancelMotion);
    window.removeEventListener('resize',cancelMotion);
    hidden.forEach(el => el.classList.remove('motion-in-transit'));
    animations.forEach(animation => animation.cancel());
    layer.remove();
  };
  media.addEventListener('change',cancelMotion);
  window.addEventListener('resize',cancelMotion);
}
