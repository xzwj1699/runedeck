import { activeResonance,cardRulesText,effectText } from './cardRules';
import { describe,expect,it } from 'vitest';
import { cardCatalog } from '../engine/cards/catalog';
import { elevateCard, fuseCards, imprintCard } from '../engine/cards/fusion';
import { resonanceCatalog, resonances } from '../engine/cards/resonances';
import { sigils } from '../engine/cards/sigils';
import { playCard } from '../engine/combat/resolver';
import { previewCardPlay } from '../engine/combat/preview';
import { createCombat, HAND_CAP } from '../engine/combat/state';
import { createProfile, observeRun, readProfile, writeProfile } from '../engine/meta/profile';
import { createRun, forgeElevate, forgeFuse } from '../engine/run/runState';
import { battleView } from './battleView';
import { codexView } from './codexView';
import { defaultChoice, forgeView, roomChoice, swapForgeChoice } from './forgeView';
import { roomLabel } from './mapView';
import { previewView } from './previewView';
import { roomView } from './shopEventView';
import { cardArt } from './cardArt';

const pull=cardCatalog.get('pull')!,shove=cardCatalog.get('shove')!,strike=cardCatalog.get('strike')!;

describe('forge order and refinements',()=>{
  it('swaps base and catalyst reversibly and compares actual ranges, first effects, bonus sigils and resolved recipes',()=>{
    const deck=[pull,shove],choice=defaultChoice();
    const swapped=swapForgeChoice(deck,choice);
    expect(swapped).toMatchObject({base:1,catalyst:0,refinement:'power'});
    expect(swapForgeChoice(deck,swapped)).toEqual(choice);
    for(const lang of ['en','zh'] as const){
      const original=fuseCards(pull,shove,'power'),reverse=fuseCards(shove,pull,'power');
      expect(original.resonance).toBe('hook-execution');
      expect(reverse.resonance).toBe('shadow-step');
      const reverseHtml=forgeView(deck,swapped,lang,'OK');
      const [current,other]=reverseHtml.split('data-forge-order="reverse"');
      expect(current).toContain('data-forge-swap');
      expect(current).toContain('data-range="MELEE"');
      expect(current).toContain(effectText(reverse,reverse.effects[0],lang));
      expect(current).toContain(sigils[reverse.sigils[0]].name[lang]);
      expect(current).toContain(resonanceCatalog['shadow-step'].name[lang]);
      expect(other).toContain('data-range="HERO_ROW"');
      expect(other).toContain(effectText(original,original.effects[0],lang));
      expect(other).toContain(sigils[original.sigils[0]].name[lang]);
      expect(other).toContain(resonanceCatalog['hook-execution'].name[lang]);
      expect(reverseHtml).toContain('data-forge-result>'+reverse.name[lang]+'</strong>');
    }
  });
  it.each(['discount','power'] as const)('projects the exact cost and numeric effects of %s before changing the permanent deck',refinement=>{
    const run=createRun(31);
    run.phase='forge';run.forgeUsed={fusion:false,imprint:false};run.deck=[strike,strike];
    const choice={...defaultChoice(),refinement},result=fuseCards(strike,strike,refinement);
    const html=roomView(run,'en',choice);
    expect(html).toContain('data-refinement="'+refinement+'" aria-pressed="true"');
    expect(html).toContain('<span class="cost">'+result.cost+'</span>');
    expect(html).toContain(cardRulesText(result,'en'));
    expect(run.deck).toHaveLength(2);
    expect(forgeFuse(run,0,1,refinement)).toBe(true);
    expect(run.deck).toEqual([result]);
  });
});

describe('mythic elevation and the local recipe journal',()=>{
  it('advertises ancient forges on the map and keeps elevation independent of spent fusion and imprint uses',()=>{
    const run=createRun(32),card=fuseCards(pull,shove,'power');
    run.phase='forge';run.deck=[card,shove];run.forgeUsed={fusion:true,imprint:true};
    expect(roomLabel('forge',1,'en')).not.toBe('Ancient Forge');
    expect(roomView(run,'en',defaultChoice())).not.toContain('data-forge-mode="mythic"');
    for(const act of [2,3]){
      run.act=act;
      expect(roomLabel('forge',act,'zh')).toBe('远古熔炉');
      const choice=roomChoice(run,defaultChoice());
      expect(choice.mode).toBe('mythic');
      const html=roomView(run,'zh',choice),output=elevateCard(card);
      expect(html).toContain(output.name.zh);
      expect(html).toContain(activeResonance(output)!.zh);
      expect(html).toContain('传奇印记槽 · 1/3');
      expect(run.mythicUsed).toBeFalsy();
    }
    expect(forgeElevate(run,0)).toBe(true);
    const html=roomView(run,'en',roomChoice(run,defaultChoice()));
    expect(html).toContain('data-forge-mode="mythic" disabled');
    expect(html).toContain('data-forge-confirm disabled');
    expect(html).toContain('Mythic elevation used');
  });
  it('shows all fourteen recipe conditions, ordinary and legendary effects, and actual saved mythic cards',()=>{
    const run=createRun(33),profile=createProfile(),printed=elevateCard(fuseCards(pull,shove,'discount'));
    const owned=imprintCard(imprintCard(printed,'LEECH'),'VOLT');
    run.deck=[owned];
    observeRun(profile,run);
    const restored=readProfile(writeProfile(profile));
    for(const lang of ['zh','en'] as const){
      const journal=codexView(restored,lang,'resonances');
      expect(journal).toContain('data-book-lang');
      expect(journal.match(/data-recipe="/g)).toHaveLength(14);
      expect(journal).toContain('1 / 14');
      for(const entry of resonances){
        expect(journal).toContain(entry.name[lang]);
        expect(journal).toContain(entry.recipe[lang]);
        expect(journal).toContain(entry.description[lang]);
        expect(journal).toContain(entry.mythic[lang]);
      }
      expect(journal).toContain('data-hall-card="'+owned.id+'"');
      expect(journal).toContain(owned.name[lang]);
      expect(journal).toContain('3/3');
      for(const id of owned.sigils) expect(journal).toContain(sigils[id].name[lang]);
    }
  });
  it('displays the effective melee reach from the owned relic, with gold resonance terms on the hand and exact board forecast',()=>{
    const card=elevateCard(fuseCards(strike,strike,'power'));
    const state=createCombat(35,{deck:[card],relics:['longhaft-rune']});
    state.units[1].pos={x:3,y:1};
    expect(cardArt(card)).toContain('class="card-art mythic-art"');
    expect(cardArt(card)).not.toBe(cardArt({...card,mythic:false}));
    const preview=previewCardPlay(state,0,state.units[1].pos)!;
    for(const lang of ['zh','en'] as const){
      const hand=battleView(state,1,lang),view=previewView(state,preview,lang);
      expect(hand).toContain('data-resonance="twinned"');
      expect(hand).toContain(lang==='zh'?'贴身1→2':'Melee 1→2');
      expect(view.summary).toContain('✦ '+resonanceCatalog.twinned.name[lang]);
      expect(view.badges.get(8)?.join(' ')).toContain('✦ '+resonanceCatalog.twinned.name[lang]);
    }
  });
});

describe('persistent and generated combat effects',()=>{
  it('previews the exact piercing bonus carried over from a blink with no available strike target',()=>{
    const blink=fuseCards(cardCatalog.get('dash')!,strike);
    const state=createCombat(37,{deck:[blink]});
    state.hand=[blink];
    const point={x:0,y:0},preview=previewCardPlay(state,0,point)!;
    expect(preview.landingStrikeAfter).toBe(4);
    expect(previewView(state,preview,'zh').summary).toContain('待用穿甲加伤 0→4');
    expect(playCard(state,0,point)).toBe(true);
    expect(battleView(state,1,'en')).toContain('Next direct hit pierces and gains +4');
    state.hand=[strike];
    state.units[1].pos={x:1,y:0};
    const hit=previewCardPlay(state,0,state.units[1].pos)!;
    expect(hit.landingStrikeAfter).toBe(0);
    expect(previewView(state,hit,'en').summary).toContain('Next piercing hit bonus 4→0');
  });
  it.each([false,true])('reveals the name, cost and exact destination of a temporary hybrid with a full hand = %s',full=>{
    const guard=cardCatalog.get('guard')!;
    const state=createCombat(38,{deck:[guard],relics:['pocket-crucible']});
    state.units[1].pos={x:2,y:1};
    expect(playCard(state,0,state.units[0].pos)).toBe(true);
    state.hand=full?[imprintCard(strike,'SWIFT'),...Array.from({length:HAND_CAP-1},()=>guard)]:[strike];
    state.drawPile=[guard];
    const preview=previewCardPlay(state,0,state.units[1].pos)!;
    const pile=full?'drawPile':'hand',generated=preview.generatedCard!;
    expect(generated.pile).toBe(pile);
    expect(generated.card).toMatchObject({temporary:true,cost:0});
    expect(previewView(state,preview,'en').summary).toContain(generated.card.name.en+' · 0 Energy · '+(full?'to draw pile':'to hand'));
    expect(playCard(state,0,state.units[1].pos)).toBe(true);
    expect(state[pile]).toContainEqual(generated.card);
    if(!full) expect(battleView(state,1,'zh')).toContain('临时 · 打出后消失');
  });
});
