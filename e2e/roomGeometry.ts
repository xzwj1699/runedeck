import {expect,type Page} from './fixtures';

// Check the painted surface including clipping by ancestors. A scrollable child may itself
// fit the viewport while a button or stat is still below the bottom edge of that child.
export async function onScreen(page:Page,selector:string) {
  const elements=page.locator(selector);
  expect(await elements.count(),selector).toBeGreaterThan(0);
  const missing=await elements.evaluateAll(nodes=>nodes.flatMap(node=>{
    const r=node.getBoundingClientRect();
    let top=0,left=0,bottom=innerHeight,right=document.documentElement.clientWidth;
    for(let p=node.parentElement;p;p=p.parentElement){
      const s=getComputedStyle(p),bounds=p.getBoundingClientRect();
      if(/auto|scroll|hidden|clip/.test(s.overflowY)){top=Math.max(top,bounds.top);bottom=Math.min(bottom,bounds.bottom);}
      if(/auto|scroll|hidden|clip/.test(s.overflowX)){left=Math.max(left,bounds.left);right=Math.min(right,bounds.right);}
    }
    const hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
    return r.height>0 && r.width>0 && r.top>=top-1 && r.bottom<=bottom+1 && r.left>=left-1 && r.right<=right+1
      && hit && node.contains(hit)?[]:[node.outerHTML.split('>')[0]+' ('+r.top.toFixed(1)+'–'+r.bottom.toFixed(1)+' in '+top.toFixed(1)+'–'+bottom.toFixed(1)+', hit '+(hit?.tagName??'none')+')'];
  }));
  expect(missing,selector).toEqual([]);
  expect(await page.evaluate(()=>({offset:scrollY,overflow:document.documentElement.scrollHeight-innerHeight}))).toEqual({offset:0,overflow:0});
}
