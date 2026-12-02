/** A fresh board may still be downloading its controller. Never carry input into a different fight or panel. */
export function openingBattleKeys<T extends object>() {
  let target:T|undefined, keys:{key:string;shiftKey:boolean}[]=[];
  const clear=()=>{target=undefined;keys=[];};
  function remember(state:T,event:Pick<KeyboardEvent,'key'|'shiftKey'|'repeat'>):boolean {
    if(!/^(?:[0-9wasdemvrzck-]|Backspace|F[1-3]|Arrow(?:Up|Down|Left|Right)|Enter| |Tab)$/i.test(event.key))return false;
    if(target!==state){clear();target=state;}
    if(event.key==='Tab' && !keys.length)return false;
    if(!event.repeat)keys.push({key:event.key,shiftKey:event.shiftKey});
    return true;
  }
  function flush(state:T|undefined,deliver:(key:string,shift:boolean)=>void){
    const pending=target===state?keys:[];
    clear();
    for(const entry of pending)deliver(entry.key,entry.shiftKey);
  }
  return {remember,flush,clear};
}

export function bindOpeningBattleKeys<T extends object>(root:HTMLElement,combat:()=>T|undefined,deliver:(event:KeyboardEvent)=>void){
  const buffer=openingBattleKeys<T>();
  return {
    clear:buffer.clear,
    capture(event:KeyboardEvent) {
      if(event.key==='Escape'){buffer.clear();return false;}
      if(!root.querySelector('[data-recording-status]') || root.querySelector('dialog[open]'))return false;
      const native=event.target instanceof Element && event.target.closest('input,textarea,select,button,a,summary');
      if(native && (native.matches('input,textarea,select') || ['Enter',' ','Tab'].includes(event.key)))return false;
      const target=combat();
      if(!target || !buffer.remember(target,event))return false;
      event.preventDefault();return true;
    },
    ready(){
      if(root.querySelector('[data-recording-status]'))return;
      const target=combat();
      buffer.flush(root.querySelector('dialog[open]')?undefined:target,(key,shiftKey)=>{
        if(combat()===target)deliver(new KeyboardEvent('keydown',{key,shiftKey,cancelable:true}));
      });
    },
  };
}
