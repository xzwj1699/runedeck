import { describe,expect,it } from 'vitest';
import { allCards,cardCatalog } from '../engine/cards/catalog';
import { charms } from '../engine/charms/catalog';
import { enemies } from '../engine/combat/enemies/catalog';
import { achievements } from '../engine/meta/achievements';
import { createProfile } from '../engine/meta/profile';
import { relics } from '../engine/relics/catalog';
import { achievementArt } from './achievementArt';
import { cardArt } from './cardArt';
import { charmArt } from './charmBelt';
import { codexResults, codexView } from './codexView';
import { relicArt } from './relicArt';
import { tokenArt } from './runes';

const shape=(svg:string)=>[...svg.matchAll(/ d="([^"]+)"/g)].map(match=>match[1]).join('|');

describe('illustrated collections',()=>{
  it('gives each catalog relic its own identifiable silhouette and engraving even in monochrome',()=>{
    const drawings=relics.map(r=>relicArt(r.id));
    expect(drawings.every(svg=>svg.startsWith('<svg')&&svg.includes('aria-hidden="true"'))).toBe(true);
    expect(new Set(drawings.map(shape)).size).toBe(relics.length);
    expect(relicArt('refracting-hourglass')).toBe(relicArt('refracting-hourglass'));
    expect(relicArt('<unknown>')).toBe('');
  });
  it('records a unique die for every achievement and keeps the drawing when it unlocks',()=>{
    const medals=achievements.map(a=>achievementArt(a.id,true));
    expect(new Set(medals.map(shape)).size).toBe(achievements.length);
    for(const award of achievements){
      const locked=achievementArt(award.id,false),earned=achievementArt(award.id,true);
      expect(locked).not.toEqual(earned);
      expect(shape(locked)).toEqual(shape(earned));
    }
    expect(achievementArt('unknown',false)).toBe('');
  });
  it('shows the actual card, enemy, relic and charm assets directly on their corresponding entries',()=>{
    const p=createProfile();
    const library=codexResults(p,'zh','codex','','all','all',Infinity);
    for(const [category,total] of [['card',allCards.length],['enemy',enemies.length],['relic',relics.length],['charm',charms.length]] as const){
      expect(library.split('data-codex-art="'+category+'"').length-1).toBe(total);
    }
    for(const [category,id,art] of [
      ['card','shove',cardArt(cardCatalog.get('shove')!)],['enemy','rift-sovereign',tokenArt('rift-sovereign',false)],
      ['relic','iron-bracer',relicArt('iron-bracer')],['charm','tidal-stone',charmArt('tidal-stone')],
    ] as const){
      expect(codexResults(p,'en','codex',id,category)).toContain(art);
    }
  });
  it.each(['zh','en'] as const)('intersects query, category and exact discovery in %s without writing progress',lang=>{
    const p=createProfile();
    p.discovered=['relic:iron-bracer','card:shove'];
    const before=JSON.stringify(p);
    for(const query of ['blacksteel','玄铁护腕','ＢＬＡＣＫＳＴＥＥＬ']){
      expect(codexResults(p,lang,'codex',query,'relic','seen')).toContain('data-relic-art="iron-bracer"');
      expect(codexResults(p,lang,'codex',query,'relic','unseen')).not.toContain('data-entry=');
      expect(codexResults(p,lang,'codex',query,'charm','seen')).not.toContain('data-entry=');
    }
    expect(codexView(p,lang,'codex','"><a>','relic','seen')).toContain('value="&quot;&gt;&lt;a&gt;"');
    expect(JSON.stringify(p)).toBe(before);
  });
  it.each(['zh','en'] as const)('matches achievement rules in both languages and preserves earned state in %s',lang=>{
    const profile=createProfile();
    profile.achievements=['trailhead'];
    for(const query of ['第一步','first room','ＦＯＯＴＦＡＬＬ']){
      expect(codexResults(profile,lang,'achievements',query,'card','seen')).toContain(achievementArt('trailhead',true));
      expect(codexResults(profile,lang,'achievements',query,'all','unseen')).not.toContain('data-achievement=');
    }
    const locked=codexView(profile,lang,'achievements','冰裂声','all','unseen');
    expect(locked).toContain(achievementArt('shatter',false));
    expect(locked).toContain(lang==='zh'?'搜索成就':'Search achievements');
    expect(locked).not.toContain('data-codex-category');
  });
});

describe('progressive collections',()=>{
  it('counts the complete library immediately and generates exactly the visible batch of artwork',()=>{
    const p=createProfile();
    const view=codexView(p,'zh');
    expect(view).toContain('325 项');
    expect(view.match(/data-entry="/g)).toHaveLength(24);
    expect(view).toContain('显示更多（已显示 24 / 325）');
    const next=codexResults(p,'en','codex','','all','all',48);
    expect(next.match(/data-entry="/g)).toHaveLength(48);
    expect(next).toContain('Show more (48 of 325 shown)');
    expect(codexResults(p,'en','codex','时序影刃','card').match(/data-entry="/g)).toHaveLength(36);
  });
});
