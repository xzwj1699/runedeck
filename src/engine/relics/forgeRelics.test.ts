import { describe, it, expect } from 'vitest';
import { cardCatalog } from '../cards/catalog';
import { fuseCards } from '../cards/fusion';
import { copyCard, type Card } from '../cards/types';
import { cloneCombat, createCombat, getHero, HAND_CAP } from '../combat/state';
import { playCard, validTargets } from '../combat/resolver';
import { previewCardPlay } from '../combat/preview';
import { makeStarterEnemies } from '../combat/starterEnemies';
import { availableNodes, createRun, enterRoom } from '../run/runState';
import { importRun, shareRun } from '../run/serialization';
import { triggerRelics } from './hooks';

const card = (id:string) => copyCard(cardCatalog.get(id)!);
function arena(hand:Card[], relics:string[] = []) {
  const enemy = makeStarterEnemies()[0];
  enemy.pos = {x:4,y:1}; enemy.hp = enemy.maxHp = 200;
  const battle = createCombat(2,{deck:[], enemies:[enemy], relics});
  getHero(battle).pos = {x:3,y:1};
  battle.energy = 10; battle.hand = hand;
  return battle;
}

describe('forge and range relics', () => {
  it('Longhaft extends melee by exactly one tile for legality, preview and resolution', () => {
    const b = arena([card('strike')]);
    getHero(b).pos.x = 2;
    expect(validTargets(b,0)).toHaveLength(0);
    b.relics.push('longhaft-rune');
    expect(validTargets(b,0)).toEqual([b.units[1].pos]);
    const hp = b.units[1].hp, loss = previewCardPlay(b,0,b.units[1].pos)!.units[0].hpDelta;
    expect(playCard(b,0,b.units[1].pos)).toBe(true);
    expect(b.units[1].hp).toBe(hp+loss);
    b.hand=[card('strike')]; getHero(b).pos.x = 1;
    expect(validTargets(b,0)).toHaveLength(0);
  });

  it('Pocket Crucible preserves its materials across saves, generates once and exhausts the free hybrid', () => {
    const run=createRun(17);
    enterRoom(run,availableNodes(run)[0].id);
    const state=arena([card('guard'),card('strike'),card('guard'),card('strike')],['pocket-crucible']);
    run.combat=state;
    expect(playCard(state,0,getHero(state).pos)).toBe(true);
    const restored=importRun(shareRun(run))!.combat!;
    for (const b of [state,restored]) {
      const before = cloneCombat(b);
      const preview=previewCardPlay(b,0,b.units[1].pos)!;
      expect(b).toEqual(before);
      expect(preview.events.some(e=>e.detail==='pocket-crucible')).toBe(true);
      expect(playCard(b,0,b.units[1].pos)).toBe(true);
      const index=b.hand.findIndex(c=>c.temporary);
      expect(b.hand[index]).toMatchObject({cost:0,temporary:true,resonance:'aegis-edge'});
      const energy=b.energy;
      expect(playCard(b,index,validTargets(b,index)[0])).toBe(true);
      expect(b.energy).toBe(energy);
      expect(playCard(b,0,getHero(b).pos)).toBe(true);
      expect(playCard(b,0,b.units[1].pos)).toBe(true);
      expect([...b.hand,...b.drawPile,...b.discardPile].some(c=>c.temporary)).toBe(false);
      expect(b.log.filter(e=>e.detail==='pocket-crucible')).toHaveLength(1);
    }
    expect(restored).toEqual(state);
  });

  it('puts the Crucible result on the draw pile when a Swift draw has refilled the hand', () => {
    const b = arena([card('guard')],['pocket-crucible']);
    triggerRelics(b,'onCardPlay',{card:card('guard')});
    b.hand=Array.from({length:HAND_CAP},()=>card('guard'));
    triggerRelics(b,'onCardPlay',{card:card('strike')});
    expect(b.hand).toHaveLength(HAND_CAP);
    expect(b.drawPile.at(-1)?.temporary).toBe(true);
  });

  it('the fork amplifies the extra siege damage, preserving the printed strike and collision', () => {
    const losses = [[],['resonance-fork']].map(relics=>{
      const b=arena([fuseCards(card('shove'),card('ember-script'))],relics);
      const hp=b.units[1].hp;
      expect(playCard(b,0,b.units[1].pos)).toBe(true);
      return hp-b.units[1].hp;
    });
    expect(losses[1]-losses[0]).toBe(1); // floor(4 × 1.35) − 4
  });

  it('Sightline Glass ignores melee and grants block only for the first ranged attack each turn', () => {
    const b=arena([card('strike'),card('rivet-shot'),card('rivet-shot')],['sightline-glass']);
    for (const expected of [0,4,4]) {
      expect(playCard(b,0,b.units[1].pos)).toBe(true);
      expect(getHero(b).block).toBe(expected);
    }
  });
});
