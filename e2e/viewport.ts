import type { BrowserContext } from 'playwright/test';

declare global {
  interface Window {
    reportRuneDeckOverflow:(problem:string)=>Promise<void>;
    checkRuneDeckViewport?:()=>Promise<void>;
  }
}

/** Measure the layout viewport, even on touch Chrome where innerWidth can inflate to fit a leaking page. */
function installViewportProbe():void {
  if(window!==window.top) return;
  const reported=new Set<string>();
  function measure():Promise<void> {
    const root=document.documentElement;
    if(!root || !document.body || !root.clientWidth) return Promise.resolve();
    const width=root.clientWidth;
    const dialogs=[...document.querySelectorAll('dialog[open]')];
    const modal=dialogs.find(d=>{
      const r=d.getBoundingClientRect();return r.left<-.5 || r.right>width+.5;
    });
    if(root.scrollWidth<=width && !modal) return Promise.resolve();
    const screen=document.querySelector('main')?.getAttribute('data-screen')??location.pathname;
    const reason=modal?'dialog outside viewport':'document overflow';
    const key=[screen,reason,width,root.scrollWidth].join('/');
    if(reported.has(key) || reported.size>=8) return Promise.resolve();
    reported.add(key);
    // Only inspect individual bounds after a document or open-dialog violation. An intentional
    // scrollport such as the map, deck or hand may contain wider content in a healthy document.
    const anchor=modal??[...document.querySelectorAll('main, main *,header,header *')].find(el=>{
      const rect=el.getBoundingClientRect();return rect.width>0 && (rect.right>width+.5 || rect.left<-.5);
    });
    const description=anchor?.outerHTML.split('>').at(0)?.slice(0,180);
    return window.reportRuneDeckOverflow(key+' '+(description??'')).catch(()=>{});
  }
  window.checkRuneDeckViewport=measure;
  let scheduled=false;
  function schedule() {
    if(scheduled) return;
    scheduled=true;requestAnimationFrame(()=>{scheduled=false;void measure();});
  }
  new MutationObserver(schedule).observe(document,{subtree:true,childList:true,attributes:true,characterData:true});
  for(const name of ['DOMContentLoaded','load','resize','focusin','input','click','toggle','transitionend','animationend'])
    window.addEventListener(name,schedule,true);
  window.addEventListener('pagehide',()=>{void measure();});
}

export async function monitorViewport(context:BrowserContext,errors:string[]):Promise<void> {
  await context.exposeBinding('reportRuneDeckOverflow',(_source,problem:string)=>{errors.push(problem);});
  await context.addInitScript(installViewportProbe);
}

export async function flushViewports(context:BrowserContext):Promise<void> {
  await Promise.all(context.pages().map(page=>page.evaluate(()=>window.checkRuneDeckViewport?.())));
}
