/** Share one import and one controller, even when multiple entry points request it at once. */
export function lazyFeature<T>(importFeature:()=>Promise<T>) {
  let current:T|undefined;
  let pending:Promise<T>|undefined;
  function load() {
    return pending ??= importFeature().then(value=>current=value).catch(error=>{
      pending=undefined;
      throw error;
    });
  }
  return {get current(){return current;},load};
}

type Feature<T>=ReturnType<typeof lazyFeature<T>>;

/** Downloads may finish in any order. Only the latest navigation can paint or move focus. */
export function featureNavigation(notify:(state:'loading'|'failed'|'ready')=>void) {
  let version=0,waiting=false;
  function cancel() {
    version++;
    const wasWaiting=waiting;
    waiting=false;
    notify('ready');
    return wasWaiting;
  }
  function open<T>(feature:Feature<T>,enter:(value:T)=>void) {
    const ticket=++version;
    if(feature.current!==undefined){waiting=false;notify('ready');enter(feature.current);return;}
    waiting=true;
    notify('loading');
    void feature.load().then(value=>{
      if(ticket!==version)return;
      waiting=false;notify('ready');enter(value);
    },()=>{
      if(ticket===version){waiting=false;notify('failed');}
    });
  }
  return {open,cancel};
}

type Resource={current:unknown;load():Promise<unknown>};

/** Battles require both input handling and recording before the first command can settle. */
export function screenFeatures(redraw:()=>void,ready:()=>void) {
  let requested:readonly Resource[]=[];
  let failed=false;
  function status(resources:readonly Resource[]):'loading'|'failed'|undefined {
    const missing=resources.filter(resource=>resource.current===undefined);
    if(!missing.length){requested=[];failed=false;return;}
    if(requested.length!==resources.length || resources.some((resource,index)=>resource!==requested[index])){
      requested=resources;failed=false;
      void Promise.all(missing.map(resource=>resource.load())).then(()=>{
        if(requested!==resources)return;
        redraw();ready();
      },()=>{
        if(requested===resources){failed=true;redraw();}
      });
    }
    return failed?'failed':'loading';
  }
  return {status};
}
