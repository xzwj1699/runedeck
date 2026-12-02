import { describe, expect, it } from 'vitest';
import { createGalleryCombat, galleryDeck } from '../engine/combat/gallery';
import { fuseCards, fuseDeck, imprintDeck } from '../engine/cards/fusion';
import { sigils } from '../engine/cards/sigils';
import { defaultChoice, forgeView, legalChoice } from './forgeView';
import { cardName, handView } from './handView';

describe('the forge workbench', () => {
  it('previews the same hybrid that joins the next battle deck', () => {
    const deck = galleryDeck();
    const choice = legalChoice(deck,{...defaultChoice(),base:1,catalyst:1});
    expect(choice.base).not.toBe(choice.catalyst);
    const result = fuseCards(deck[choice.base],deck[choice.catalyst],choice.refinement);
    for (const lang of ['zh','en'] as const) {
      const panel = forgeView(deck,choice,lang,'OK');
      expect(panel).toContain(result.name[lang]);
      expect(panel).toContain(sigils[result.sigils[0]].name[lang]);
    }
    expect(fuseDeck(deck,choice.base,choice.catalyst,choice.refinement)).toEqual(result);
    const battle = createGalleryCombat(86,deck);
    expect([...battle.drawPile,...battle.hand]).toContainEqual(result);
    expect(handView([result],3,'zh')).toContain('融合');
    expect(cardName(result,'en')).toContain('Fused');
  });

  it('retains the requested imprint when legal and avoids duplicate or full slots', () => {
    const deck = galleryDeck();
    imprintDeck(deck,0,'ECHO');
    const choice = legalChoice(deck,{...defaultChoice(),mode:'imprint',sigil:'ECHO'});
    expect(choice.sigil).not.toBe('ECHO');
    expect(forgeView(deck,choice,'en','Apply')).toContain(sigils[choice.sigil].description.en);
    imprintDeck(deck,0,choice.sigil);
    expect(legalChoice(deck,choice).base).not.toBe(0);
  });

  it('disables confirmation when no eligible materials are available', () => {
    const deck = [galleryDeck()[0]];
    expect(forgeView(deck,defaultChoice(),'zh','确认')).toContain('data-forge-confirm disabled');
  });
});
