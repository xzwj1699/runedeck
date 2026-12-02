import type { Profile } from '../engine/meta/profile';
import type { Lang } from './i18n';
import { codexCategories,codexStatuses,codexTabs,codexView,type CodexStatus,type CodexTab } from './codexView';
import { collectionMatches,collectionPageSize,collectionRow,moreText,visibleKeys } from './codexCollection';

type CollectionTab='codex'|'achievements';
interface Collection {
  query:string;
  status:CodexStatus;
  limit:number;
  scrollTop:number;
  open:string[];
}
const newCollection=():Collection=>({query:'',status:'all',limit:collectionPageSize,scrollTop:0,open:[]});
const entryKey=(row:HTMLElement)=>row.dataset.entry??row.dataset.achievement;

export function createJournalBrowser(root:HTMLElement, profile:Profile, language:()=>Lang) {
  let tab:CodexTab='codex';
  let category:(typeof codexCategories)[number]='all';
  const filters:Record<CollectionTab,Collection>={codex:newCollection(),achievements:newCollection()};
  const current=()=>filters[tab==='achievements'?'achievements':'codex'];
  const results=()=>root.querySelector<HTMLElement>('[data-codex-results]');
  const cache=new WeakMap<HTMLElement,Map<string,HTMLElement>>();
  function remember(nodes:Map<string,HTMLElement>,rows:Iterable<HTMLElement>) {
    for(const row of rows){const key=entryKey(row);if(key)nodes.set(key,row);}
  }
  function cacheFor(list:HTMLElement):Map<string,HTMLElement> {
    let nodes=cache.get(list);
    if(!nodes){
      nodes=new Map();
      remember(nodes,list.querySelectorAll<HTMLElement>('[data-entry],[data-achievement]'));
      cache.set(list,nodes);
    }
    return nodes;
  }

  function refresh(extend=false) {
    const section=results(),list=section?.querySelector<HTMLElement>('[data-collection-list]');
    if(!section||!list||(tab!=='codex'&&tab!=='achievements'))return;
    const filter=current(),lang=language(),sectionTab=tab,nodes=cacheFor(list);
    if(!extend)filter.limit=collectionPageSize;
    const {keys,count}=collectionMatches(profile,lang,tab,filter.query,category,filter.status);
    const wanted=visibleKeys(keys,filter.limit);
    const missing=wanted.filter(id=>!nodes.has(id));
    if(missing.length){
      const template=document.createElement('template');
      template.innerHTML=missing.map(id=>collectionRow(profile,lang,sectionTab,id)).join('');
      remember(nodes,template.content.querySelectorAll<HTMLElement>('[data-entry],[data-achievement]'));
    }
    const active=new Set(wanted);
    // Keep retained rows and their SVGs in their original DOM positions. Insert the rest in registry order.
    for(const row of Array.from(list.children)){
      if(row instanceof HTMLElement && entryKey(row) && !active.has(entryKey(row)!))row.remove();
    }
    const empty=list.querySelector<HTMLElement>('.collection-empty')!;
    let cursor:Element|null=list.firstElementChild;
    for(const id of wanted){
      const row=nodes.get(id)!;
      if(row===cursor)cursor=cursor.nextElementSibling;else list.insertBefore(row,cursor);
    }
    empty.hidden=keys.length>0;
    const countNode=section.querySelector<HTMLElement>('.codex-count')!;
    if(countNode.textContent!==count)countNode.textContent=count;
    const more=section.querySelector<HTMLButtonElement>('[data-codex-more]')!;
    more.hidden=keys.length===wanted.length;
    more.textContent=moreText(wanted.length,keys.length,lang);
    if(!extend)list.scrollTop=0;
  }
  root.addEventListener('input',event=>{
    if(event.target instanceof HTMLInputElement && 'codexSearch' in event.target.dataset){
      current().query=event.target.value;refresh();
    }
  });
  root.addEventListener('change',event=>{
    const field=event.target;
    if(!(field instanceof HTMLSelectElement))return;
    if('codexCategory' in field.dataset)category=codexCategories.find(key=>key===field.value)??'all';
    else if('codexStatus' in field.dataset)current().status=codexStatuses.find(key=>key===field.value)??'all';
    else return;
    refresh();
  });
  root.addEventListener('click',event=>{
    if(!(event.target instanceof HTMLElement)||!event.target.closest('[data-codex-more]'))return;
    const oldCount=results()?.querySelectorAll('[data-entry]').length??0;
    current().limit=oldCount+collectionPageSize;
    refresh(true);
    const firstNew=results()?.querySelectorAll<HTMLElement>('[data-entry] summary')[oldCount];
    firstNew?.focus({preventScroll:true});
    firstNew?.scrollIntoView({block:'nearest'});
  });

  function rememberReading() {
    const section=results(),old=section?.dataset.codexResults,list=section?.querySelector('[data-collection-list]');
    if(!list||(old!=='achievements'&&old!=='codex'))return;
    filters[old].scrollTop=list.scrollTop;
    filters[old].open=Array.from(list.querySelectorAll<HTMLDetailsElement>('details[open]'),d=>d.dataset.entry!);
  }
  return {
    select(value?:string) {
      const next=codexTabs.find(key=>key===value);
      if(!next)return false;
      tab=next;return true;
    },
    view() {
      rememberReading();
      const f=current();
      return codexView(profile,language(),tab,f.query,category,f.status,f.limit);
    },
    mount() {
      const list=results()?.querySelector<HTMLElement>('[data-collection-list]');
      if(!list)return;
      const f=current(),nodes=cacheFor(list);
      for(const key of f.open){
        const row=nodes.get(key);
        if(row instanceof HTMLDetailsElement)row.open=true;
      }
      list.scrollTop=f.scrollTop;
    },
  };
}
