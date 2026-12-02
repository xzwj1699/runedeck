import { describe,expect,it } from 'vitest';
import { allCards,cardCatalog } from '../engine/cards/catalog';
import { fuseCards,elevateCard } from '../engine/cards/fusion';
import { copyCard, type EffectStep, type Rarity } from '../engine/cards/types';
import { vanguardCards } from '../engine/cards/vanguard';
import { cardCrest } from './cardCrests';
import { cardArt } from './cardArt';
import { cardEmblems } from './cardEmblems';
import { cardBorder,cardFrameTier } from './cardFrames';

describe('procedural card illustrations',()=>{
  it('generates distinct inline geometry for the whole catalog deterministically, without external references or duplicate DOM ids',()=>{
    const svg=allCards.map(cardArt);
    expect(new Set(svg).size).toBe(allCards.length);
    for(const [i,card] of allCards.entries()){
      expect(cardArt(copyCard(card))).toBe(svg[i]);
      expect(svg[i]).not.toMatch(/\b(?:href|id)=|<image|<script|http:|data:image/);
    }
  });
  it('retains four engraved school silhouettes under monochrome and mythic foil',()=>{
    const schools=['vanguard','elementalist','artificer','chronoblade'] as const;
    const silhouettes=schools.map(hero=>{
      const crest=cardCrest(hero,'#999','#111','#eee');
      const paths=[...crest.matchAll(/ d="([^"]+)"/g)].map(m=>m[1]);
      expect(paths.length).toBeGreaterThanOrEqual(8);
      expect(cardArt({...vanguardCards[0],hero,mythic:true})).toContain('data-crest="'+hero+'"');
      return paths.join('');
    });
    expect(new Set(silhouettes).size).toBe(4);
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

const tactics:Record<EffectStep['kind'],string>={
  PUSH:'shove',PULL:'pull',SWAP:'exchange',MOVE:'dash',BLOCK_SLAM:'slam',ROW_DAMAGE:'sundial-cut',
  DRAW:'study',GAIN_ENERGY:'banked-second',COUNTER:'iron-hour',SUMMON:'hand-turret',OVERCHARGE:'charge-key',
  DETONATE_CONSTRUCTS:'chain-igniter',AFTERIMAGE:'inscribe-moment',REWIND:'rewind-guard',GAIN_STEP:'swift-parry',
  DAMAGE:'strike',BLOCK:'guard',SET_TILE:'ember-script',
};

describe('tactical engravings and material borders',()=>{
  it('uses a different silhouette for each of the 18 actions on actual cards',()=>{
    const paths=new Set<string>();
    for(const [kind,id] of Object.entries(tactics)){
      const card=cardCatalog.get(id)!;
      const [emblem]=cardEmblems(card);
      expect(emblem.kind,id).toBe(kind);
      paths.add(emblem.shape);
      expect(cardArt(card)).toContain(`data-tactic="${kind}" data-tactic-role="primary"`);
    }
    expect(paths.size).toBe(Object.keys(tactics).length);
  });

  it('distinguishes five deployments, all terrain inscriptions, and a row from a cross',()=>{
    const seals=allCards.flatMap(cardEmblems);
    const deployments=seals.filter(e=>e.kind==='SUMMON');
    expect(new Set(deployments.map(e=>e.variant))).toEqual(new Set(['turret','shock-coil','shield-pillar','frost-beacon','explosive-core']));
    expect(new Set(deployments.map(e=>e.shape)).size).toBe(5);
    const terrain=seals.filter(e=>e.kind==='SET_TILE');
    expect(new Set(terrain.map(e=>e.variant))).toEqual(new Set(['FIRE','FROST','SHOCK','SPIKE','CHASM','POISON','RUNE_AMP']));
    const normal=cardEmblems({...cardCatalog.get('ember-script')!,effects:[{kind:'SET_TILE',tile:'NORMAL',amount:0}]})[0];
    expect(new Set([...terrain,normal].map(e=>e.shape)).size).toBe(8);
    const cross=cardEmblems(cardCatalog.get('sweep')!)[0],row=cardEmblems(cardCatalog.get('sundial-cut')!)[0];
    expect(cross.variant).toBe('cross');
    expect(cross.shape).not.toBe(row.shape);
  });

  it('preserves the base insignia and distinct catalyst on reversal, upgrades and legendary elevation',()=>{
    const shove=cardCatalog.get('shove')!,hook=cardCatalog.get('pull')!;
    for(const [base,catalyst] of [[hook,shove],[shove,hook]]){
      const fused=fuseCards(base,catalyst,'power'), expected=[cardEmblems(base)[0],cardEmblems(catalyst)[0]];
      for(const printed of [fused,{...fused,upgraded:true},elevateCard(fused)]){
        const before=copyCard(printed);
        expect(cardEmblems(printed)).toEqual(expected);
        expect(cardArt(printed)).toContain(`data-tactic="${expected[1].kind}" data-tactic-role="secondary"`);
        expect(printed).toEqual(before);
      }
    }
    expect(cardEmblems(fuseCards(shove,shove)).map(seal=>seal.kind)).toEqual(['PUSH','DAMAGE']);
    for(const type of ['curse','status'] as const){
      const ailment=allCards.find(c=>c.type===type)!;
      expect(cardEmblems(ailment)).toEqual([]);
      expect(cardArt(ailment)).toContain(`data-card-type="${type}"`);
    }
  });

  it('encodes the five material tiers with distinct outlines and corner geometry under monochrome',()=>{
    const base=cardCatalog.get('strike')!,hybrid=fuseCards(base,cardCatalog.get('shove')!);
    const normalTiers:Rarity[]=['common','uncommon','rare'];
    const versions=[...normalTiers.map(rarity=>({...base,rarity})),hybrid,elevateCard(hybrid)];
    const tiers=versions.map(cardFrameTier);
    expect(tiers).toEqual(['common','uncommon','rare','fused','mythic']);
    const frames=tiers.map(t=>Array.from(cardBorder(t).matchAll(/ d="([^"]+)"/g),m=>m[1]));
    expect(new Set(frames.map(paths=>paths[0])).size).toBe(5);
    expect(new Set(frames.map(paths=>paths.slice(1).join('|'))).size).toBe(5);
    expect(cardFrameTier({...base,rarity:'starter',upgraded:true})).toBe('common');
    versions.forEach((card,i)=>{
      const art=cardArt(card);
      expect(art).toContain('data-card-frame="'+tiers[i]+'"');
      expect(art).toContain(cardBorder(tiers[i]));
    });
  });
});
