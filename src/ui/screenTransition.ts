import './roomClosure.css';

/** A logical screen can be rendered repeatedly for focus, translations and state updates. */
export function createScreenTransition(){
  let previous:string|undefined;
  return (element:HTMLElement,key:string,reduced:boolean)=>{
    const enter=previous!==undefined && key!==previous && !reduced;
    previous=key;
    element.toggleAttribute('data-screen-enter',enter);
  };
}
