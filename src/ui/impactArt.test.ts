import {describe,expect,it} from 'vitest';
import {createCombat} from '../engine/combat/state';
import type {CombatEvent} from '../engine/types';
import {motionCues} from './motion';
import {impactArt} from './impactArt';
import {eventSounds} from './presentation';
import {previewView,paintPreview} from './previewView';

const effects=[
  ['wall','wall-impact','撞墙','Wall'],['unit','unit-impact','相撞','Impact'],
  ['MELT','melt','融化','Melt'],['SUPERCONDUCT','shock','超导','Superconduct'],
  ['DETONATE','detonate','爆燃','Detonate'],['OVERLOAD','overload','过载','Overload'],
  ['SHATTER','shatter','碎冰','Shatter'],
] as const;

describe('spatial collision and element feedback',()=>{
  it.each(effects)('links %s to its own silhouette, localized accessible forecast, cell, and synthesized cue', (effect,sound,zh,en)=>{
    const pos={x:3,y:2},state=createCombat();
    const kind=effect==='wall'||effect==='unit'?'collision':'reaction';
    const events:CombatEvent[]=[{kind,detail:effect,to:pos,amount:4}];
    expect(eventSounds(events)).toEqual([sound]);
    const [cue]=motionCues(events,state.units,false);
    expect(cue).toMatchObject({kind:kind==='collision'?'impact':'burst',pos,detail:effect});
    const art=impactArt(cue.detail);
    expect(art).toContain('data-impact-vfx="'+effect+'"');
    expect(art).toContain('class="impact-fragments"');
    expect(art).not.toMatch(/\b(?:href|id)=|<image|<script|http:|data:image/);
    expect(motionCues(events,state.units,true)).toEqual([]);
    for(const [lang,label] of [['zh',zh],['en',en]] as const){
      const forecast=previewView(state,{events,blockDelta:0,energyDelta:0,goldDelta:0,tiles:[],units:[]},lang);
      expect(forecast.summary).toContain('D3 '+label);
      const painted:string[]=[];
      const root={querySelectorAll:()=>[],querySelector:(selector:string)=> selector==='[data-cell="13"]'?
        {insertAdjacentHTML:(_:string,html:string)=>painted.push(html)}:null} as unknown as HTMLElement;
      paintPreview(root,forecast);
      expect(painted.join('')).toContain('data-preview-effect="'+effect+'"');
      expect(painted.join('')).toContain(label);
    }
  });
  it('distinguishes all seven effects geometrically in monochrome and skips unknown events',()=>{
    const geometry=effects.map(([id])=>[...impactArt(id).matchAll(/ d="([^"]+)"/g)].map(m=>m[1]).join(''));
    expect(new Set(geometry).size).toBe(7);
    expect(impactArt(undefined)).toBe('');
    expect(impactArt('toString')).toBe('');
  });
});
