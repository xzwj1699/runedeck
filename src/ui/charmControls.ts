import { charmCatalog,type CharmId } from '../engine/charms/catalog';
import { charmTargets,previewCharmUse } from '../engine/charms/actions';
import type { CombatState } from '../engine/combat/state';
import type { CombatInput } from '../engine/combat/input';
import { samePos,WIDTH } from '../engine/grid';
import type { Pos } from '../engine/types';
import { tr,type Lang } from './i18n';
import { charmScarcity } from './charmBelt';
import { coord } from './intentView';
import { paintPreview,previewView } from './previewView';

interface Host {state():CombatState|undefined;lang():Lang;resetAim():void;commit(input:CombatInput):void}
type Stage='idle'|'browse'|'target';
const at=(n:number):Pos=>({x:n%WIDTH,y:Math.floor(n/WIDTH)});
const index=(p:Pos)=>p.x+WIDTH*p.y;
export function cycleCharmChoice(current:number,offset:number,total:number):number {
  return total?(current+offset+total)%total:-1;
}

/** Selecting a charm never consumes it. All three input devices submit the same checked combat command. */
export function createCharmControls(root:HTMLElement,host:Host){
  let slot=0,stage:Stage='idle',target:Pos|undefined,armed:number|undefined;
  function clear(){
    stage='idle';target=undefined;armed=undefined;
    const belt=root.querySelector<HTMLElement>('[data-charm-belt]');
    if(belt) belt.dataset.charmMode='idle';
    const detail=belt?.querySelector<HTMLElement>('[data-charm-detail]');
    if(detail) detail.hidden=true;
    belt?.querySelectorAll('[data-charm-slot][aria-pressed=true]').forEach(b=>b.setAttribute('aria-pressed','false'));
    root.querySelectorAll('[data-charm-target]').forEach(el=>el.removeAttribute('data-charm-target'));
  }
  function paint(){
    if(stage==='idle') return;
    const state=host.state(),id=state?.belt?.[slot],belt=root.querySelector<HTMLElement>('[data-charm-belt]');
    if(!state || !id || !belt){clear();return;}
    const stone=charmCatalog.get(id)!,lang=host.lang(),t=tr(lang);
    belt.dataset.charmMode=stage;
    belt.querySelectorAll<HTMLElement>('[data-charm-slot]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.charmSlot)===slot)));
    const detail=belt.querySelector<HTMLElement>('[data-charm-detail]');
    if(detail){
      detail.hidden=false;
      detail.textContent=stone.name[lang]+' · '+charmScarcity(id,lang)+' · '+stone.description[lang]+' '+(stage==='browse'?
        t('方向键选槽，Enter 瞄准。','Use arrows to choose a slot, then Enter to aim.'):t('Esc 取消。','Esc cancels.'));
    }
    const options=stage==='target'?charmTargets(state,slot):[];
    if(target && !options.some(p=>samePos(p,target!))) target=undefined;
    target??=options[0];
    root.querySelectorAll<HTMLElement>('[data-cell]').forEach(cell=>{
      const i=Number(cell.dataset.cell),legal=options.some(p=>index(p)===i);
      cell.toggleAttribute('data-charm-target',legal);
      for(const cls of ['step-target','step-enable','out-of-range','legal','aim']) cell.classList.remove(cls);
      cell.classList.toggle('legal',legal);
      cell.classList.toggle('aim',!!target && index(target)===i);
      const tag=legal?' · '+t('符石目标','Charm target'):'';
      cell.setAttribute('aria-label',(cell.dataset.baseLabel??cell.title)+tag);
      cell.title=(cell.dataset.baseTitle??cell.title)+tag;
    });
    const forecast=target && previewCharmUse(state,slot,target);
    const view=forecast && previewView(state,forecast,lang);
    paintPreview(root,view);
    const read=root.querySelector<HTMLElement>('.aim-readout');
    if(read) read.textContent=stone.name[lang]+(target && view?' → '+coord(target)+' · '+view.summary:
      stage==='target'?' · '+t('没有合法目标','No legal targets'):' · '+stone.description[lang]);
    const approach=root.querySelector<HTMLElement>('.approach-hint');
    if(approach) approach.hidden=true;
    const hint=root.querySelector<HTMLElement>('.touch-aim-hint');
    if(hint){
      hint.hidden=stage!=='target' || !target;
      if(!hint.hidden) hint.textContent=armed!==undefined?t('再点同格使用符石','Tap the same tile again to use the charm'):
        t('点目标预览，再点同格使用；方向键选目标，Enter 确认。','Tap a target to preview and again to use. Arrows aim, Enter confirms.');
    }
  }
  function choose(i:number,next:Stage,focus:boolean){
    if(!host.state()?.belt?.[i]) return;
    if(stage==='idle') host.resetAim();
    slot=i;stage=next;target=undefined;armed=undefined;
    if(focus) root.querySelector<HTMLElement>(`[data-charm-slot="${i}"]`)?.focus({preventScroll:true});
    paint();
  }
  function inspect(el:Element):boolean{
    if(stage==='idle') return false;
    const cell=el.closest<HTMLElement>('[data-cell]');
    if(stage==='target' && cell?.hasAttribute('data-charm-target')){
      const p=at(Number(cell.dataset.cell));
      if(!target || !samePos(p,target)){target=p;armed=undefined;paint();}
    }
    return true;
  }
  function use(id:CharmId){
    if(target) host.commit({kind:'charm',slot,charmId:id,pos:target});
  }
  function activate(button:HTMLButtonElement):boolean{
    const d=button.dataset,state=host.state();
    if(!state) return false;
    if(d.charmDiscard!==undefined){
      const i=Number(d.charmDiscard),id=state.belt?.[i];
      if(id) host.commit({kind:'discard-charm',slot:i,charmId:id});
      return true;
    }
    if(d.charmSlot!==undefined){choose(Number(d.charmSlot),'target',false);return true;}
    if(stage==='idle') return false;
    if(d.cell!==undefined){
      const i=Number(d.cell),id=state.belt?.[slot];
      if(stage!=='target' || !button.hasAttribute('data-charm-target') || !id) return true;
      target=at(i);
      if(armed===i) use(id); else {armed=i;paint();}
      return true;
    }
    if(d.card!==undefined || d.stepDirection!==undefined) host.resetAim();
    return false;
  }
  function keyboard(e:KeyboardEvent):boolean{
    const key=e.key.toLowerCase(),state=host.state();
    if(!state) return false;
    if(key==='c' || /^f[1-3]$/.test(key)){
      e.preventDefault();
      if(!e.repeat) choose(key==='c'?0:Number(key.slice(1))-1,key==='c'?'browse':'target',true);
      return true;
    }
    if(stage==='idle') return false;
    const control=e.target instanceof Element && e.target.closest('button,summary,input,textarea,select');
    if(control && !control.matches('[data-cell],[data-charm-slot]') && ['enter',' ','tab'].includes(key)) return false;
    const offset=key==='arrowleft'||key==='arrowup'||(key==='tab'&&e.shiftKey)?-1:
      key==='arrowright'||key==='arrowdown'||key==='tab'?1:0;
    if(offset){
      e.preventDefault();
      if(stage==='browse') choose(cycleCharmChoice(slot,offset,state.belt?.length??0),'browse',true);
      else{
        root.querySelector<HTMLElement>(`[data-charm-slot="${slot}"]`)?.focus({preventScroll:true});
        const options=charmTargets(state,slot);
        const i=target?options.findIndex(p=>samePos(p,target!)):-1;
        target=options[cycleCharmChoice(i,offset,options.length)];armed=undefined;paint();
      }
      return true;
    }
    if(key==='enter'||key===' '){
      e.preventDefault();
      if(!e.repeat && stage==='browse') choose(slot,'target',true);
      else if(!e.repeat && state.belt?.[slot]) use(state.belt[slot]);
      return true;
    }
    if(key==='escape'){e.preventDefault();host.resetAim();return true;}
    if(/^[0-9wasdmr-]$/.test(key)) host.resetAim();
    return false;
  }
  return {clear,paint,inspect,activate,keyboard};
}
