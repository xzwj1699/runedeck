import { cardCatalog } from '../engine/cards/catalog';
import type { HeroId } from '../engine/cards/types';
import { enemyCatalog } from '../engine/combat/enemies/catalog';
import type { SearchResult } from '../engine/puzzles/search';
import type { WorkshopDesign } from '../engine/puzzles/workshop';
import type { Direction,Tile } from '../engine/types';
import type { Lang } from './i18n';
import { workshopModel } from './workshopModel';
import { workshopView } from './workshopView';
import './workshop.css';

const storageKey='runedeck.workshop.v1';
export function createWorkshop(root:HTMLElement,lang:()=>Lang,redraw:()=>void) {
  let active=false,selected=8,species='raider',card='strike',focusAfter='';
  let touch=window.matchMedia('(pointer:coarse)').matches;
  root.addEventListener('pointerdown',event=>{if(active)touch=event.pointerType==='touch';});
  root.addEventListener('keydown',()=>{if(active)touch=false;});
  function focusPlaytest() {
    const target=root.querySelector<HTMLElement>(touch?'[data-battle-table] h1':'[data-card="0"]');
    if(target){if(touch)target.tabIndex=-1;target.focus({preventScroll:true});}
  }
  function draw() {
    if(!active) return;
    const previous=document.activeElement;
    const attr=previous instanceof HTMLElement && root.contains(previous)?previous.getAttributeNames().find(a=>a.startsWith('data-ws-')):undefined;
    const selector=focusAfter || (attr?'['+attr+']':'');
    redraw();
    if(selector) {
      let target=root.querySelector<HTMLElement>(selector);
      if(target?.matches(':disabled')) target=root.querySelector<HTMLElement>('[data-ws-status]');
      if(!target && model.data.attempt) target=root.querySelector<HTMLElement>('[data-card="0"],[data-end],[data-ws-edit]');
      if(attr==='data-ws-status' && model.data.status==='solved' && !model.data.attempt)
        target=root.querySelector<HTMLElement>('[data-ws-play]:enabled')??target;
      if(target?.matches('[data-card="0"]'))focusPlaytest();
      else target?.focus({preventScroll:true});
    }
    focusAfter='';
  }
  const model=workshopModel({
    read:()=>localStorage.getItem(storageKey),write:raw=>localStorage.setItem(storageKey,raw),updated:draw,
    verify(design,depth,done,failed) {
      try {
        const worker=new Worker(new URL('./workshopWorker.ts',import.meta.url),{type:'module'});
        worker.onmessage=(event:MessageEvent<SearchResult>)=>done(event.data);
        worker.onerror=event=>{event.preventDefault();failed();};
        worker.postMessage({design,depth});
        return ()=>worker.terminate();
      } catch {queueMicrotask(failed);return ()=>{};}
    },
  });
  function update(change:(draft:WorkshopDesign)=>void,focus:string) {
    const next:WorkshopDesign=JSON.parse(JSON.stringify(model.data.design));
    change(next);
    focusAfter=focus;
    if(!model.edit(next)) model.data.message='field';
    draw();
  }
  root.addEventListener('input',event=>{
    const input=event.target;
    if(!active || model.data.attempt) return;
    if(input instanceof HTMLTextAreaElement && input.hasAttribute('data-ws-code')) model.data.code=input.value;
    if(input instanceof HTMLInputElement && (input.hasAttribute('data-ws-hp') || input.hasAttribute('data-ws-energy'))) {
      const draft=model.data.design,foe=draft.enemies.find(e=>e.at===selected),hp=input.hasAttribute('data-ws-hp');
      const value=input.valueAsNumber;
      if (!input.validity.valid || !Number.isInteger(value) || (hp?foe?.hp:draft.energy)===value) return;
      update(next=>{
        if (!hp) next.energy=value;
        else {const enemy=next.enemies.find(e=>e.at===selected);if(enemy) enemy.hp=value;}
      },hp?'[data-ws-hp]':'[data-ws-energy]');
      return;
    }
    if(input instanceof HTMLInputElement && input.hasAttribute('data-ws-name')) {
      if(model.data.design.name===input.value) return;
      const cursor=input.selectionStart;
      update(d=>{d.name=input.value;},'[data-ws-name]');
      if(cursor!==null) root.querySelector<HTMLInputElement>('[data-ws-name]')?.setSelectionRange(cursor,cursor);
    }
  });
  root.addEventListener('change',event=>{
    const input=event.target;
    if(!active || model.data.attempt || !(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) return;
    const value=input.value,d=input.dataset;
    if('wsCard' in d) {if(cardCatalog.has(value)) card=value;return;}
    if('wsEnemy' in d && !model.data.design.enemies.some(e=>e.at===selected)) {
      if(enemyCatalog.has(value)) species=value;
      return;
    }
    const field=Object.keys(d).find(k=>['wsEnergy','wsHero','wsTerrain','wsHp','wsIntent','wsDirection','wsEnemy'].includes(k));
    if(!field) return;
    if(field==='wsEnergy' && input instanceof HTMLInputElement && input.valueAsNumber===model.data.design.energy) return;
    if(field==='wsHp' && input instanceof HTMLInputElement && input.valueAsNumber===model.data.design.enemies.find(e=>e.at===selected)?.hp) return;
    update(design=>{
      const foe=design.enemies.find(e=>e.at===selected);
      if(field==='wsEnergy') design.energy=input instanceof HTMLInputElement?input.valueAsNumber:Number(value);
      if(field==='wsHero') design.hero=value as HeroId;
      if(field==='wsTerrain') design.tiles[selected]=value as Tile;
      if(field==='wsHp' && foe) foe.hp=input instanceof HTMLInputElement?input.valueAsNumber:Number(value);
      if(field==='wsDirection' && foe) foe.direction=value as Direction;
      if(field==='wsIntent' && foe) foe.intent=Number(value);
      if(field==='wsEnemy' && foe) {
        const def=enemyCatalog.get(value);
        if(def){foe.species=value;foe.intent=0;foe.hp=def.hp;species=value;}
      }
    },'[data-ws-'+field.slice(2).toLowerCase()+']');
  });
  root.addEventListener('keydown',event=>{
    const el=event.target;
    if(!active || !(el instanceof HTMLButtonElement) || el.dataset.wsCell===undefined) return;
    const offsets:Record<string,number>={ArrowUp:-5,ArrowDown:5,ArrowLeft:-1,ArrowRight:1};
    if(!Object.hasOwn(offsets,event.key)) return;
    event.preventDefault();event.stopPropagation();
    const at=Number(el.dataset.wsCell),next=at+offsets[event.key];
    if(next<0 || next>14 || (Math.abs(offsets[event.key])===1 && Math.floor(next/5)!==Math.floor(at/5))) return;
    selected=next;focusAfter='[data-ws-cell="'+selected+'"]';draw();
  });
  function click(button:HTMLButtonElement):boolean {
    if(!active || !Object.keys(button.dataset).some(k=>k.startsWith('ws'))) return false;
    if(button.disabled) return true;
    const d=button.dataset;
    if(d.wsCell!==undefined) {selected=Number(d.wsCell);focusAfter='[data-ws-cell="'+selected+'"]';draw();}
    if('wsPlaceHero' in d) update(s=>{s.start=selected;},'[data-ws-cell="'+selected+'"]');
    if('wsPlaceEnemy' in d) update(s=>{s.enemies.push({at:selected,species,hp:enemyCatalog.get(species)!.hp,intent:0,direction:'left'});},'[data-ws-hp]');
    if('wsRemoveEnemy' in d) update(s=>{s.enemies=s.enemies.filter(e=>e.at!==selected);},'[data-ws-place-enemy]');
    if('wsAddCard' in d) update(s=>s.hand.push(card),'[data-ws-card]');
    if(d.wsRemoveCard!==undefined) update(s=>s.hand.splice(Number(d.wsRemoveCard),1),'[data-ws-card]');
    if('wsVerify' in d) model.verify();
    if('wsDeepen' in d) model.deepen();
    if('wsCancel' in d) model.cancelCheck();
    if('wsExport' in d) {model.exportCode();root.querySelector<HTMLTextAreaElement>('[data-ws-code]')?.select();}
    if('wsImport' in d) model.importCode();
    if('wsPlay' in d) {focusAfter='[data-card="0"]';model.play();}
    if('wsEdit' in d) {focusAfter='[data-ws-cell="'+selected+'"]';model.editMode();}
    return true;
  }
  return {open(){active=true;model.open();},leave(){active=false;model.leave();},view:()=>workshopView(model.data,selected,species,card,lang()),
    state:model.state,pending:model.pending,acknowledge:model.acknowledge,commit:model.commit,click,focusPlaytest};
}
