import { describe,expect,it } from 'vitest';
import { createCombat } from '../engine/combat/state';
import { actBackdrop } from './actBackdrop';
import { battleView } from './battleView';
import { boardView } from './boardView';

const scenes=['gallery','crucible','sanctum','rift'] as const;
describe('illustrated board scenery',()=>{
  it.each(scenes.map((scene,i)=>({act:i+1,scene})))('uses the same $scene landscape on the interactive and standalone Act $act boards',({act,scene})=>{
    const state=createCombat();
    const svg=actBackdrop(act);
    expect(svg).toContain('data-scene="'+scene+'"');
    expect(svg).toContain('data-act-backdrop="'+act+'"');
    expect(svg).toContain('aria-hidden="true" focusable="false"');
    expect(svg).not.toMatch(/\b(?:href|id)=|<image|<animate|<script|http:|data:image/);
    const layers=svg.match(/data-scene-motion=/g)??[];
    expect(layers.length).toBeGreaterThanOrEqual(1);
    expect(layers.length).toBeLessThanOrEqual(3);
    for(const lang of ['zh','en'] as const){
      for(const html of [boardView(state,lang,act),battleView(state,act,lang)]){
        expect(html).toContain(svg);
        expect(html.match(/ data-cell="/g)).toHaveLength(15);
      }
    }
  });
  it('uses four different sets of landscape geometry, even with all colors stripped',()=>{
    const drawings=scenes.map((_,i)=>[...actBackdrop(i+1).matchAll(/ d="([^"]+)"/g)].map(match=>match[1]).join(''));
    expect(new Set(drawings).size).toBe(4);
    expect(actBackdrop(0)).toBe(actBackdrop(1));
  });
});
