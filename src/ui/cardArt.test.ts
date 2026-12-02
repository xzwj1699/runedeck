import { describe,expect,it } from 'vitest';
import { allCards } from '../engine/cards/catalog';
import { fuseCards } from '../engine/cards/fusion';
import { copyCard } from '../engine/cards/types';
import { vanguardCards } from '../engine/cards/vanguard';
import { cardArt } from './cardArt';

describe('procedural card illustrations',()=>{
  it('generates distinct inline geometry for the whole catalog deterministically, without external references or duplicate DOM ids',()=>{
    const svg=allCards.map(cardArt);
    expect(new Set(svg).size).toBe(allCards.length);
    for(const [i,card] of allCards.entries()){
      expect(cardArt(copyCard(card))).toBe(svg[i]);
      expect(svg[i]).not.toMatch(/\b(?:href|id)=|<image|<script|http:|data:image/);
    }
  });
  it('separately encodes type, school, element, card identity and fused foil',()=>{
    const base=vanguardCards[0], original=cardArt(base);
    for(const replacement of [{hero:'artificer'},{id:'variant'},{type:'power'},{effects:[{kind:'SET_TILE',tile:'FROST',amount:0}]}] as const){
      const card=copyCard(base);
      Object.assign(card,replacement);
      expect(cardArt(card)).not.toBe(original);
    }
    const fused=fuseCards(base,vanguardCards[1]);
    expect(cardArt(fused)).toContain('class="card-art foil"');
    expect(cardArt(fused)).not.toBe(cardArt({...fused,rarity:'rare'}));
  });
});
