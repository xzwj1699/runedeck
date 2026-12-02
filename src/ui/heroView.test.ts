import { describe,expect,it } from 'vitest';
import { heroes } from '../engine/heroes';
import { constructCatalog, constructKinds, summonConstruct } from '../engine/combat/constructs';
import { createCombat, getHero } from '../engine/combat/state';
import { previewCardPlay } from '../engine/combat/preview';
import { artificerCards } from '../engine/cards/artificer';
import { relicCatalog } from '../engine/relics/catalog';
import { heroView } from './heroView';
import { inspectIntent } from './intentView';
import { previewView } from './previewView';
import { tokenArt } from './runes';

describe('hero loadout and construct inspection',()=>{
  it('renders each selected hero as a native radio with the exact starting deck and relic in both languages',()=>{
    for(const hero of heroes) for(const lang of ['zh','en'] as const){
      const view=heroView(hero.id,lang);
      expect(view).toContain('data-hero="'+hero.id+'" checked');
      expect(view).toContain(hero.lore[lang]);
      expect(view).toContain(relicCatalog.get(hero.starterRelic)!.name[lang]);
      for(const c of hero.starterDeck()) expect(view).toContain(c.name[lang]);
    }
    expect(new Set(heroes.map(h=>tokenArt(h.id,true))).size).toBe(3);
    expect(new Set(constructKinds.map(id=>tokenArt(id,false))).size).toBe(5);
  });
  it('reports the summoned machine HP, exact charge transition, explosion and destruction',()=>{
    const state=createCombat(91);
    const pos={x:2,y:1};
    const choose=(id:string)=>{state.hand=[artificerCards.find(c=>c.id===id)!];};
    choose('loose-core');
    const summoned=previewCardPlay(state,0,pos)!;
    expect(previewView(state,summoned,'en').summary).toContain('Summon Blast Core · 8 HP');
    const core=summonConstruct(state,pos,'explosive-core')!;
    expect(inspectIntent(state,core,'zh').summary).toContain(constructCatalog['explosive-core'].description.zh);
    choose('charge-key');
    expect(previewView(state,previewCardPlay(state,0,pos)!,'zh').summary).toContain('过载 0→1');
    choose('chain-igniter');
    const blast=previewView(state,previewCardPlay(state,0,getHero(state).pos)!,'en').summary;
    expect(blast).toContain('Detonate 12');
    expect(blast).toContain('Destroyed');
  });
});
