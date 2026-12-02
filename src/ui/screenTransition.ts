import './roomClosure.css';

/** A logical screen can be rendered repeatedly for focus, translations and state updates. */
export function createScreenTransition(){
  let previous:string|undefined;
  let previousVisit:object|undefined;
  return (element:HTMLElement,key:string,reduced:boolean,visit?:object)=>{
    const changed=key!==previous || visit!==previousVisit;
    const enter=previous!==undefined && changed && !reduced;
    previous=key;
    previousVisit=visit;
    element.toggleAttribute('data-screen-enter',enter);
    return changed;
  };
}
