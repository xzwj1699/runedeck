import { describe,expect,it } from 'vitest';
import { enemies,makeEnemy } from '../engine/combat/enemies/catalog';
import { affixes } from '../engine/combat/enemies/intentGeometry';
import { createCombat } from '../engine/combat/state';
import { boardView,enemiesView } from './boardView';
import { eliteBadge } from './eliteBadge';
import { inspectIntent } from './intentView';
import { tokenArt } from './runes';

const eliteDefs=enemies.filter(def=>def.rank==='elite');
const mechanismIds=['element-core','rock-pillar','star-mirror','sigil-mirror','rift-minion'];
const paths=(svg:string)=>Array.from(svg.matchAll(/<path\b[^>]*\bd="([^"]+)"/g),match=>match[1]);

describe('carved enemy portraits',()=>{
  it('gives every catalog entry and every summoned opponent a distinct silhouette, independent of color and metadata',()=>{
    const ids=[...enemies.map(def=>def.id),...mechanismIds];
    const outlines=ids.map(id=>{
      const svg=tokenArt(id,false),geometry=paths(svg);
      expect(svg,id).toContain('data-portrait="'+id+'"');
      expect(svg,id).not.toMatch(/<image|<use|href=|url\(/);
      expect(geometry.length,id).toBeGreaterThanOrEqual(3);
      expect(tokenArt(id,false),id).toBe(svg);
      return geometry[0];
    });
    expect(ids).toHaveLength(51);
    expect(new Set(outlines).size).toBe(ids.length);
    expect(paths(tokenArt('element-core',false))).not.toEqual(paths(tokenArt('explosive-core',false)));
  });
  it('handles unknown imported templates without substituting a known opponent or interpolating external markup',()=>{
    for(const id of ['"><script>','toString','constructor','unlisted-archer']){
      const svg=tokenArt(id,false);
      expect(svg).toContain('data-portrait="unknown"');
      expect(svg).not.toContain('<script>');
      expect(paths(svg)).not.toEqual(paths(tokenArt('archer',false)));
    }
  });
  it.each(enemies)('$id has identical geometry in the grid and intel dossier',def=>{
    const state=createCombat(51,{enemies:[makeEnemy(def,{x:3,y:1},'room-foe')]});
    const art=tokenArt(def.id,false);
    expect(boardView(state,'zh')).toContain(art);
    expect(enemiesView(state,'en')).toContain(art);
    const unit=state.units.find(u=>u.id==='room-foe')!;
    expect(!!eliteBadge(unit,'zh')).toBe(def.rank==='elite');
  });
  it.each(eliteDefs)('$id displays the live bilingual affix in a board badge and a focusable inspection',def=>{
    const state=createCombat(57,{enemies:[makeEnemy(def,{x:2,y:1})]});
    const unit=state.units[1],affix=def.affix!;
    for(const lang of ['zh','en'] as const){
      const badge=eliteBadge(unit,lang),summary=inspectIntent(state,unit,lang).summary;
      expect(badge).toContain('data-elite-badge="'+affix+'"');
      expect(badge).toContain(affixes[affix].name[lang]);
      expect(summary).toContain(affixes[affix].description[lang]);
      expect(boardView(state,lang)).toContain(badge);
      expect(enemiesView(state,lang)).toContain(summary);
    }
  });
  it('uses different monochrome marks for every affix and does not crown a barbed boss',()=>{
    const elite=makeEnemy(eliteDefs[0],{x:2,y:1});
    const marks=Object.keys(affixes).map(id=>eliteBadge({...elite,affix:id as keyof typeof affixes},'zh').match(/<g\b.*?<\/g>/)?.[0]);
    expect(marks).not.toContain(undefined);
    expect(new Set(marks).size).toBe(marks.length);
    expect(eliteBadge({...elite,boss:true,affix:'barbed'},'en')).toBe('');
  });
});
