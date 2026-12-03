import { describe, expect, it } from 'vitest';
import { previewCardPlay } from '../combat/preview';
import { playCard, validTargets } from '../combat/resolver';
import { createCombat, getHero } from '../combat/state';
import type { Pos, Unit } from '../types';
import { allCards, cardCatalog } from './catalog';
import { fuseCards } from './fusion';
import { rangeDescription, rangeNames, rangeTiles, restoreCardRange } from './range';
import { copyCard } from './types';

const card = (id: string) => copyCard(cardCatalog.get(id)!);
function foe(id: string, x: number, y: number): Unit {
  return { id, templateId: id, kind: 'enemy', name: { zh:id, en:id }, pos: { x, y }, hp: 50, maxHp: 50, block: 0 };
}
function battle(id: string, ...enemies: Unit[]) {
  return createCombat(19, { deck: [card(id)], enemies });
}
const pos = (x: number, y: number): Pos => ({ x, y });

describe('spatial card catalog', () => {
  it('gives each of 156 unique cards a declared, bilingual range and reserves global reach for rare expensive spells', () => {
    expect(new Set(allCards.map(c => c.id)).size).toBe(156);
    expect(new Set(allCards.map(c => c.range))).toEqual(new Set(Object.keys(rangeNames)));
    for (const c of allCards) {
      for (const text of [rangeNames[c.range], rangeDescription(c)]) {
        expect(text.zh).toMatch(/[\u3400-\u9fff]/);
        expect(text.en).toMatch(/[a-z]/i);
      }
      if (c.range === 'GLOBAL') {
        expect(c.rarity).toBe('rare');
        expect(c.hero).toBe('elementalist');
        expect(c.cost).toBeGreaterThanOrEqual(2);
      }
      if (c.lob) expect(c.range).toBe('RANGED_2_4');
      if (c.linePierce) expect(c.range).toBe('HERO_ROW');
    }
  });

  it('rejects diagonals for a blade, includes distance two for a polearm, and rejects any farther target', () => {
    const state = battle('strike', foe('near',1,0), foe('diagonal',2,0), foe('far',3,0));
    const before = JSON.stringify(state);
    expect(validTargets(state,0)).toEqual([pos(1,0)]);
    expect(previewCardPlay(state,0,pos(2,0))).toBeUndefined();
    expect(playCard(state,0,pos(2,0))).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
    state.hand = [card('riposte')];
    expect(validTargets(state,0)).toEqual([pos(1,0),pos(2,0)]);
  });

  it('stops a row shot at the first enemy while clearing allied constructs, and a piercing row reaches enemies on both sides', () => {
    const state = battle('rivet-shot', foe('left',0,1),foe('near',2,1),foe('far',4,1),foe('off-row',3,0));
    expect(validTargets(state,0)).toEqual([pos(0,1),pos(2,1)]);
    state.units[2].kind='construct';
    expect(validTargets(state,0)).toEqual([pos(0,1),pos(4,1)]);
    state.hand=[card('red-skein')];
    expect(validTargets(state,0)).toEqual([pos(0,1),pos(4,1)]);
    const preview=previewCardPlay(state,0,pos(4,1))!;
    expect(playCard(state,0,pos(4,1))).toBe(true);
    expect(state.units.slice(1).map(u=>u.hp)).toEqual([43,50,43,50]);
    expect(preview.units.filter(u=>u.hpDelta<0).map(u=>u.id)).toEqual(['left','far']);
  });

  it('allows a diagonal direct shot with an open shortest path; an arcing spell clears blocked paths', () => {
    const state = battle('copper-stitch', foe('target',3,2),foe('block-east',2,1),foe('block-south',1,2));
    expect(validTargets(state,0)).not.toContainEqual(pos(3,2));
    state.units[2].hp=0;
    expect(validTargets(state,0)).toContainEqual(pos(3,2));
    state.units[2].hp=50;
    state.hand=[card('ember-stitch')];
    expect(validTargets(state,0)).toContainEqual(pos(3,2));
    expect(validTargets(state,0)).not.toContainEqual(pos(2,1));
    getHero(state).pos=pos(0,0);
    state.units[1].pos=pos(4,2);
    expect(validTargets(state,0)).not.toContainEqual(pos(4,2));
    state.hand=[card('furnace-lace')];
    expect(validTargets(state,0)).toContainEqual(pos(4,2));
  });

  it('clips a hero-centered cross at the edge, striking only adjacent foes', () => {
    const state = battle('sweep',foe('east',1,0),foe('south',0,1),foe('diagonal',1,1),foe('far',4,0));
    const hero=getHero(state);
    hero.pos=pos(0,0);
    expect(rangeTiles(state,hero,card('sweep'))).toEqual([pos(0,0),pos(1,0),pos(0,1)]);
    expect(validTargets(state,0)).toEqual([hero.pos]);
    expect(playCard(state,0,hero.pos)).toBe(true);
    expect(state.units.slice(1).map(u=>u.hp)).toEqual([44,44,50,50]);
  });

  it.each([['strike',7],['riposte',5]] as const)('previews and resolves exactly +30%% before Block on a %s backstab', (id,base) => {
    for (const [heroX, foeX] of [[1,2],[2,1]]) {
      const state=battle(id,foe('foe',foeX,1));
      const hero=getHero(state), enemy=state.units[1];
      hero.pos=pos(heroX,1);
      enemy.block=2;
      const behind=heroX>foeX;
      const amount=Math.floor(base*(behind?1.3:1));
      const preview=previewCardPlay(state,0,enemy.pos)!;
      const before=state.log.length;
      expect(playCard(state,0,enemy.pos)).toBe(true);
      expect(preview.events).toEqual(state.log.slice(before));
      const rear=preview.events.filter(e=>e.kind==='backstab');
      expect(rear).toHaveLength(Number(behind));
      if(behind) expect(rear[0]).toMatchObject({targetId:'foe',amount});
      expect(enemy.hp).toBe(50-amount+2);
    }
  });

  it('does not award a rear bonus to a ranged attack from beyond the enemy', () => {
    const state=battle('rivet-shot',foe('foe',0,1));
    const enemy=state.units[1];
    expect(playCard(state,0,enemy.pos)).toBe(true);
    expect(enemy.hp).toBe(43);
    expect(state.log.some(e=>e.kind==='backstab')).toBe(false);
  });

  it('blinks over blockers and earns an additional tactical step without moving through the intermediate tile', () => {
    const state=battle('dash',foe('blocker',2,1));
    const hero=getHero(state), target=pos(4,1);
    state.tiles[7]='CHASM';
    expect(validTargets(state,0)).not.toContainEqual(pos(1,0));
    const preview=previewCardPlay(state,0,target)!;
    expect(playCard(state,0,target)).toBe(true);
    expect([hero.pos,hero.hp,hero.block,state.freeSteps]).toEqual([target,hero.maxHp,2,2]);
    expect(preview.freeStepsDelta).toBe(1);
  });

  it('upgrades legacy movement effects and preserves the boundary of an upgraded same-target hybrid', () => {
    const oldDash = card('dash');
    oldDash.effects = [{ kind:'MOVE', amount:1 }, { kind:'BLOCK', amount:2 }, { kind:'BLOCK', amount:3 }];
    oldDash.upgraded = true;
    oldDash.description.en = 'Move to an empty tile and gain 2 Block. Gain 3 Block.';
    oldDash.description.zh = '移至一个空格，获得 2 点格挡。 获得 3 点格挡。';
    const hybrid = fuseCards(oldDash, card('flicker'));
    // Older same-target fusions stored both materials as one untagged sequence.
    hybrid.effects = [...oldDash.effects.map(step => ({...step})), {kind:'MOVE',amount:1}];
    restoreCardRange(hybrid);
    expect(hybrid.range).toBe('RANGED_2_4');
    expect(hybrid.effects.map(e => [e.kind,e.amount,e.targeting])).toEqual([
      ['MOVE',4,undefined], ['BLOCK',2,undefined], ['GAIN_STEP',1,undefined], ['BLOCK',3,undefined], ['MOVE',4,'EMPTY_TILE'],
    ]);
    expect(hybrid.description.en).toContain('extra tactical step. Gain 3 Block.');
    const restored = copyCard(hybrid);
    restoreCardRange(hybrid);
    expect(hybrid).toEqual(restored);
  });

  it('enforces catalyst reach after the base and skips an unavailable catalyst without striking the distant target', () => {
    const state=battle('rivet-shot',foe('far',4,1),foe('close',1,0));
    const [far,close]=state.units.slice(1);
    const hybrid=fuseCards(card('rivet-shot'),card('strike'));
    state.hand=[hybrid];
    expect(playCard(state,0,far.pos)).toBe(true);
    expect([far.hp,close.hp]).toEqual([43,43]);
    close.hp=0;
    state.hand=[hybrid];
    expect(playCard(state,0,far.pos)).toBe(true);
    expect(far.hp).toBe(36);
  });
});
