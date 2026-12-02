import { describe,expect,it } from 'vitest';
import { cardCatalog } from '../engine/cards/catalog';
import { elevateCard,fuseCards,imprintCard } from '../engine/cards/fusion';
import { resonanceCatalog } from '../engine/cards/resonances';
import { sigils } from '../engine/cards/sigils';
import { createRun } from '../engine/run/runState';
import { buildCard,buildReport,coreCards } from './buildCard';
import { cardArt } from './cardArt';
import { runEndingView } from './runEndingView';
import { relicArt } from './relicArt';

function ending(){
  const r=createRun(81,'artificer',{ascension:5});
  const fuse=(a:string,b:string)=>fuseCards(cardCatalog.get(a)!,cardCatalog.get(b)!,'power');
  const first=fuse('pull','shove'),mythic=imprintCard(elevateCard(fuse('shove','pull')),'ECHO');
  r.deck=[first,cardCatalog.get('guard')!,mythic,fuse('guard','strike'),fuse('dash','strike')];
  r.relics.push('longhaft-rune');r.phase='victory';r.act=3;r.defeated={enemies:12,bosses:3};
  return r;
}
describe('final build calling card',()=>{
  it('presents the actual mythic instance before up to two other fusions and leaves permanent order untouched',()=>{
    const r=ending(),before=JSON.stringify(r.deck);
    r.deck.push({...r.deck[2],temporary:true});
    const built=coreCards(r.deck);
    expect(built).toEqual([r.deck[2],r.deck[0],r.deck[3]]);
    expect(JSON.stringify(r.deck.slice(0,-1))).toBe(before);
    const html=buildCard(r,'en');
    expect(html).toContain('Full deck <b>5</b>');
    expect(html).toContain('3 / 4');
    expect(html).toContain(cardArt(r.deck[2]));
    expect(html.indexOf('data-build-core="'+r.deck[2].id+'"')).toBeLessThan(html.indexOf('data-build-core="'+r.deck[0].id+'"'));
  });
  it.each(['zh','en'] as const)('shares the same final stats, resonance and imprints visible in the calling card (%s)',lang=>{
    const r=ending(),m=r.deck[2],report=buildReport(r,lang),html=runEndingView(r,lang);
    expect(report).toContain(m.name[lang]);
    expect(report).toContain(resonanceCatalog[m.resonance!].name[lang]);
    for(const sigil of m.sigils){expect(report).toContain(sigils[sigil].name[lang]);expect(html).toContain('data-build-sigil="'+sigil+'"');}
    expect(report).toContain(lang==='zh'?'进阶 5 · 种子 81 · 第 3 幕':'Ascension 5 · Seed 81 · Act 3');
    expect(report).toContain(lang==='zh'?'击败 12 名敌人（含 3 名首领）':'12 enemies defeated (including 3 bosses)');
    expect(report).toContain(lang==='zh'?'牌组 5 张，融合 4 张，传奇 1 张':'Deck 5 · Fused 4 · Mythic 1');
    expect(report).toContain(lang==='zh'?'遗物 2 · 发条核心、长柄符文':'Relics 2 · Clockwork Core, Longhaft Rune');
    expect(report).not.toContain('<svg');expect(report).not.toContain('Mythic Mythic');
    for(const id of r.relics)expect(html).toContain(relicArt(id));
    expect(html).toContain('data-relic-strip="ending"');
  });
  it.each(['zh','en'] as const)('keeps ordinary defeat, true victory, tower retirement and missing kill records accurate in %s',lang=>{
    const r=createRun(3,'chronoblade');r.hp=0;r.phase='defeat';delete r.defeated;
    expect(buildCard(r,lang)).toContain('data-empty-core');
    expect(buildReport(r,lang)).toContain(lang==='zh'?'远征陨落':'Defeat');
    expect(buildReport(r,lang)).toContain(lang==='zh'?'击败数未记录':'Defeats unrecorded');
    r.phase='victory';r.act=4;r.defeated={enemies:4,bosses:1,partial:true};
    expect(buildReport(r,lang)).toContain('≥4');
    expect(buildReport(r,lang)).toContain(lang==='zh'?'真结局':'True ending');
    r.act=1;r.tower={cycle:2,rooms:37,retired:true,defeated:{enemies:0,bosses:0}};
    const report=buildReport(r,lang);
    expect(report).toContain(lang==='zh'?'星塔退隐':'Tower retirement');
    expect(report).toContain(lang==='zh'?'星塔第 4 层':'Tower floor 4');
    expect(report).not.toContain('≥4');
  });
  it('escapes card names in every markup surface and leaves the clipboard text readable',()=>{
    const r=ending();r.deck[2].name.en='<Final & forged>';
    expect(buildCard(r,'en')).not.toContain('<Final & forged>');
    expect(buildCard(r,'en')).toContain('&lt;Final &amp; forged&gt;');
    expect(buildReport(r,'en')).toContain('<Final & forged>');
  });
});
