import {test,expect,type Page} from './fixtures';
import {activate,submitCombatInput} from './combatInput';
import {firstBranch,restore,savedRun} from './runHelpers';
import {sounds,type SoundCue} from '../src/audio/sfx';
import {walkRift} from '../test-support/riftWalk';
import {applyCombatInput,type CombatInput} from '../src/engine/combat/input';
import {cloneCombat} from '../src/engine/combat/state';
import {createRun,enterRoom} from '../src/engine/run/runState';
import {shareRun} from '../src/engine/run/serialization';

declare global {
  interface Window {audioTrace:{devices:number;starts:number[]}}
}

async function instrument(page:Page){
  await page.addInitScript(()=>{
    const trace:{devices:number;starts:number[]}={devices:0,starts:[]};
    window.audioTrace=trace;
    const NativeContext=window.AudioContext;
    window.AudioContext=class extends NativeContext {
      constructor(...options:ConstructorParameters<typeof NativeContext>){super(...options);trace.devices++;}
      createOscillator(){
        const oscillator=super.createOscillator(),param=oscillator.frequency;
        const set=param.setValueAtTime.bind(param),start=oscillator.start.bind(oscillator);
        let initial=0;
        param.setValueAtTime=(value,time)=>{initial=value;return set(value,time);};
        oscillator.start=when=>{start(when);trace.starts.push(initial);};
        return oscillator;
      }
    };
  });
  await page.goto('/');
  await page.locator('[data-new]').hover();
  expect(await page.evaluate(()=>window.audioTrace.devices)).toBe(0);
  await page.locator('[data-settings]').click();
  await page.locator('[data-mute=music]').check();
  expect(await page.evaluate(()=>window.audioTrace.devices)).toBe(1);
  await page.keyboard.press('Escape');
}

async function hear(page:Page,cue:SoundCue,perform:()=>Promise<void>){
  await page.evaluate(()=>{window.audioTrace.starts.length=0;});
  await perform();
  const expected=sounds[cue].map(t=>t.hz);
  // Observe pitch values on started native Chrome oscillators, also checking the order within the chord.
  await expect.poll(()=>page.evaluate(notes=>window.audioTrace.starts.some((_,index)=>
    notes.every((hz,i)=>window.audioTrace.starts[index+i]===hz)),expected),{message:cue}).toBe(true);
}

function journeyAudio() {
  let charm:{code:string;input:CombatInput}|undefined;
  let resonance:{code:string;input:CombatInput}|undefined;
  let mythic:{code:string;index:number}|undefined;
  walkRift(2654393344,(run,action)=>{
    if(!mythic && action.kind==='elevate') mythic={code:shareRun(run),index:action.index};
    if(!charm && action.kind==='charm') charm={code:shareRun(run),input:action};
    if(!resonance && action.kind==='play' && run.combat){
      const before=run.combat,after=cloneCombat(before);
      const input={...action,cardId:before.hand[action.index].id};
      if(applyCombatInput(after,input) && after.outcome==='active' && after.log.slice(before.log.length).some(e=>e.kind==='resonance')){
        resonance={code:shareRun(run),input};
      }
    }
  });
  if(!charm || !resonance || !mythic) throw Error('Audio route did not receive all three battle and crafting options');
  return {charm,resonance,mythic};
}

test('真实落子、撤步与遗物提示使用独立音色，静音后相同提交保持安静',async({page,isMobile})=>{
  await instrument(page);
  await page.locator('[data-seed]').fill('9');
  for(const s of ['[data-new]','[data-start]','[data-node]:enabled']) await activate(page.locator(s),isMobile);
  const card=page.locator('[data-card="1"]'),teal=page.locator('[data-cell="7"]'),undo=page.locator('[data-undo-approach]');
  const setup=await savedRun(page);
  const move=async()=>{if(isMobile) await card.tap();else await page.keyboard.press('2');await activate(teal,isMobile);};
  await hear(page,'approach-step',move);
  await hear(page,'approach-undo',()=>activate(undo,isMobile));
  expect((await savedRun(page)).combat).toEqual(setup.combat);
  await page.locator('[data-settings]').click();await page.locator('[data-mute=sfx]').check();await page.keyboard.press('Escape');
  await page.evaluate(()=>{window.audioTrace.starts.length=0;});
  await move();await activate(undo,isMobile);
  expect((await savedRun(page)).combat).toEqual(setup.combat);
  expect(await page.evaluate(()=>window.audioTrace.starts)).toEqual([]);
  await page.locator('[data-settings]').click();await page.locator('[data-mute=sfx]').uncheck();await page.keyboard.press('Escape');
  await move();
  await hear(page,'relic-ping',()=>activate(page.locator('[data-cell="8"]'),isMobile));
  expect((await savedRun(page)).combat?.log.some(e=>e.kind==='relic' && e.detail==='iron-bracer')).toBe(true);
});

test('减少动态仍可听见真实共鸣选材与出炉、传奇钟鸣、符石、战斗共鸣和陨落和弦',async({page,isMobile})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await instrument(page);
  await expect(page.locator('html')).toHaveClass(/reduce-motion/);
  await restore(page,shareRun(firstBranch(14)));
  await activate(page.locator('[data-room-type=forge]:enabled').first(),isMobile);
  const alternative=page.locator('[data-radar-kind]:not([aria-current])').first();
  await hear(page,'resonance',()=>activate(alternative,isMobile));
  await page.evaluate(()=>{window.audioTrace.starts.length=0;});
  await activate(page.locator('[data-lang]'),isMobile);
  expect(await page.evaluate(()=>window.audioTrace.starts)).toEqual([]);
  await hear(page,'resonance',()=>activate(page.locator('[data-forge-confirm]'),isMobile));
  expect((await savedRun(page)).deck.some(c=>c.resonance)).toBe(true);
  const {charm,resonance,mythic}=journeyAudio();
  await restore(page,mythic.code);
  await activate(page.locator('[data-forge-mode=mythic]'),isMobile);
  await page.locator('[data-forge-input=base]').selectOption(String(mythic.index));
  await hear(page,'mythic',()=>activate(page.locator('[data-forge-confirm]'),isMobile));
  expect((await savedRun(page)).deck[mythic.index].mythic).toBe(true);
  for(const [cue,checkpoint] of [['charm',charm],['resonance',resonance]] as const){
    await restore(page,checkpoint.code);
    await hear(page,cue,()=>submitCombatInput(page,checkpoint.input,isMobile));
  }
  const run=createRun(1,'vanguard',{ascension:2});
  enterRoom(run,run.map[0].id);
  while(run.combat!.turn<60){
    const later=cloneCombat(run.combat!);
    applyCombatInput(later,{kind:'end'});
    if(later.outcome==='defeat') break;
    if(!applyCombatInput(run.combat!,{kind:'end'})) throw Error('Missing lethal enemy turn');
  }
  await restore(page,shareRun(run));
  await hear(page,'defeat',()=>submitCombatInput(page,{kind:'end'},isMobile));
  await expect(page.locator('[data-battle-result]')).toBeVisible();
});
