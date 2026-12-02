import { afterEach,expect,it,vi } from 'vitest';
import { sounds } from '../audio/sfx';
import { bossMessages } from '../engine/combat/bosses/messages';
import type { CombatEvent } from '../engine/types';
import { bossBeats,clearBossFeedback,feedbackMarkup,presentBossFeedback } from './bossFeedback';
import { eventSounds } from './presentation';

const counters=['shell-break','crucible-overload','loom-overload','cut-laser','anchor-break','chrono-recoil','rift-lock'];
const event=(detail:string):CombatEvent=>({kind:'boss',detail});
afterEach(()=>{clearBossFeedback();vi.unstubAllGlobals();vi.useRealTimers();});

it('routes seven distinct break textures to the SFX bus and reserves a separate astrolabe motif',()=>{
  const events=[...counters,'rift-shift'].map(event);
  const tones=bossBeats(events).map(b=>sounds[b.cue]);
  expect(new Set(tones.map(s=>JSON.stringify(s))).size).toBe(8);
  expect(eventSounds([...events,...events])).toEqual(bossBeats(events).map(b=>b.cue));
  expect(bossBeats([{kind:'move',detail:'rift-shift'},event('opening-ward')])).toEqual([]);
});

it.each(counters)('%s uses its localized combat log name on the gold banner in both languages',id=>{
  const events=[event(id),event(id)];
  for(const lang of ['en','zh'] as const){
    const html=feedbackMarkup(events,lang);
    expect(html.match(/data-boss-break=/g)).toHaveLength(1);
    expect(html).toContain('data-boss-break="'+id+'"');
    expect(html).toContain(bossMessages[id]![lang]);
  }
});

it('generates a dedicated deterministic astrolabe on the actual shift event',()=>{
  const html=feedbackMarkup([event('rift-shift')],'zh');
  expect(html).toContain('data-rift-shift');
  expect(html).toContain('astrolabe-rim');
  expect(html).toContain('星盘移界');
  expect(feedbackMarkup([{kind:'move',detail:'rift-shift'}],'zh')).toBe('');
});

it.each([true,false])('keeps the text for 2400 ms and applies only permitted hit-stop and recoil (reduced=%s)',reduced=>{
  vi.useFakeTimers();
  const layer={className:'',innerHTML:'',setAttribute:vi.fn(),querySelector:()=>({}),remove:vi.fn()};
  const animation={playState:'running',pause(){this.playState='paused';},play(){this.playState='running';}};
  const arena={dataset:{} as Record<string,string>,isConnected:true,animate:vi.fn(()=>({cancel:vi.fn()}))};
  vi.stubGlobal('document',{body:{append:vi.fn()},documentElement:{classList:{contains:()=>reduced}},
    createElement:()=>layer,querySelector:()=>({getAnimations:()=>[animation]})});
  vi.stubGlobal('window',{setTimeout,clearTimeout});
  const host={querySelector:()=>arena} as unknown as HTMLElement;
  presentBossFeedback(host,[event('shell-break')],'zh',reduced);
  expect(layer.innerHTML).toContain('岩壳崩解');
  expect(layer.setAttribute).toHaveBeenCalledWith('role','status');
  expect(Object.hasOwn(arena.dataset,'bossHitstop')).toBe(!reduced);
  expect(animation.playState).toBe(reduced?'running':'paused');
  vi.advanceTimersByTime(110);
  expect(animation.playState).toBe('running');
  expect(arena.animate).toHaveBeenCalledTimes(reduced?0:1);
  vi.advanceTimersByTime(2289);
  expect(layer.remove).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(layer.remove).toHaveBeenCalledOnce();
});
