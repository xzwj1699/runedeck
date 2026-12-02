import { test,expect } from './fixtures';
import { monitorViewport,flushViewports } from './viewport';

test('布局监测区分可滚动面板与真正溢出视口的 1 像素',async({browser,page,baseURL},info)=>{
  const viewport=page.viewportSize()!,touch=!!info.project.use.hasTouch;
  const calibration=await browser.newContext({viewport,isMobile:touch,hasTouch:touch});
  try{
    const reports:string[]=[];
    await monitorViewport(calibration,reports);
    const path=baseURL+'/layout-calibration';
    // Isolate deliberately broken geometry from the game's browser-health fixture.
    await calibration.route(path,route=>route.fulfill({contentType:'text/html',body:`<!doctype html>
      <meta name="viewport" content="width=device-width,initial-scale=1"><style>
        body {margin:0} section {overflow-x:auto} .strip {width:2000px;height:35px}
        dialog {max-width:70vw} #leak {height:1px}
      </style><main data-screen="calibration"><section><div class="strip"></div></section><div id="leak"></div>
        <dialog><section><div class="strip"></div></section></dialog></main>`}));
    const probe=await calibration.newPage();
    await probe.goto(path);
    await probe.evaluate(()=>document.querySelector('dialog')!.showModal());
    await flushViewports(calibration);
    expect(reports).toEqual([]);
    await probe.locator('#leak').evaluate(el=>{el.style.width='calc(100vw + 1px)';});
    await flushViewports(calibration);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toContain('calibration/document overflow/'+viewport.width+'/'+(viewport.width+1));
  } finally {await calibration.close();}
});
