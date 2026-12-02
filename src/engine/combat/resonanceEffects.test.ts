import { describe, expect, it } from 'vitest';
import { allCards, cardCatalog } from '../cards/catalog';
import { canFuse, elevateCard, fuseCards, imprintCard } from '../cards/fusion';
import { matchResonance, resonances, type ResonanceId } from '../cards/resonances';
import type { Card, HeroId } from '../cards/types';
import { setTerrain, tileAt } from '../elements';
import type { Pos, Unit } from '../types';
import { summonConstruct } from './constructs';
import { previewCardPlay } from './preview';
import { endTurn, playCard } from './resolver';
import { createCombat, getHero, type CombatState } from './state';

const material = (id: string) => cardCatalog.get(id)!;
const pos = (x: number, y: number): Pos => ({x,y});
const samples: Record<ResonanceId, [string, string]> = {
  'ember-impact':['shove','ember-script'], 'frost-ram':['shove','rime-script'],
  'blink-blade':['dash','strike'], 'aegis-edge':['guard','strike'], 'hook-execution':['pull','strike'],
  'venom-flare':['ember-stitch','moss-thread'], 'storm-circuit':['copper-stitch','rime-stitch'],
  'launch-rig':['hand-turret','rail-nudge'], overclock:['hand-turret','charge-key'],
  flow:['scribe','measured-breath'], 'tidal-push':['red-skein','shear-wind'],
  'shadow-step':['exchange','strike'], twinned:['strike','strike'], colossus:['brace','avalanche'],
};

function fused(id: ResonanceId, mythic = false): Card {
  const [a,b] = samples[id];
  const card = fuseCards(material(a), material(b));
  expect(card.resonance).toBe(id);
  return mythic ? elevateCard(card) : card;
}
function enemy(id: string, x: number, y: number): Unit {
  return { id, templateId:id, kind:'enemy', hp:120, maxHp:120, block:0, pos:pos(x,y), name:{zh:id,en:id} };
}
function setup(card: Card, ...foes: Unit[]): CombatState {
  return createCombat(19, { deck:[card], enemies:foes.length ? foes : [enemy('target',2,1)] });
}
function cast(state: CombatState, target: Pos) {
  const snapshot = JSON.stringify(state);
  const preview = previewCardPlay(state, 0, target)!;
  expect(preview).toBeDefined();
  expect(JSON.stringify(state)).toBe(snapshot);
  const previous=state.log.length;
  expect(playCard(state,0,target)).toBe(true);
  expect(state.log.slice(previous)).toEqual(preview.events);
  return preview;
}

describe('fusion resonance matching', () => {
  it('applies Glass Cannon once to both the collision and its Resonance Fork bonus', () => {
    const hitAmounts = (glass: boolean) => {
      const state = setup(fused('frost-ram'),enemy('target',2,1),enemy('obstacle',3,1));
      state.relics.push('resonance-fork');
      if (glass) state.custom=['glass-cannon'];
      const events = cast(state,pos(2,1)).events;
      return events.filter(e=>e.kind==='damage' && e.unitId==='obstacle').map(e=>e.amount);
    };
    const standard = hitAmounts(false);
    expect(standard.slice(0,2)).toEqual([10,1]);
    expect(hitAmounts(true)).toEqual(standard.map(amount=>amount! * 2));
  });
  it('provides localized recipe, rules and Mythic text for all 14 recipes', () => {
    expect(new Set(resonances.map(r => r.id))).toEqual(new Set(Object.keys(samples)));
    for (const r of resonances) for (const text of [r.name,r.recipe,r.description,r.mythic]) {
      expect(text.zh).toMatch(/[\u3400-\u9fff]/);
      expect(text.en).toMatch(/[a-z]/i);
    }
  });
  it('makes all fourteen recipes and both material orders available through real same-hero or neutral rewards', () => {
    const found = new Set<ResonanceId>();
    for (const hero of ['elementalist','artificer','vanguard'] as HeroId[]) {
      const pool = allCards.filter(c => c.hero === hero || c.hero === 'neutral');
      for (const a of pool) for (const b of pool) {
        if (!canFuse(a,b)) continue;
        const id = matchResonance(a,b);
        if (id && id === matchResonance(b,a)) found.add(id);
      }
    }
    expect(found).toEqual(new Set(Object.keys(samples)));
  });
  it('lets the Vanguard swap two starting materials to prioritize a different resonance', () => {
    expect(fuseCards(material('pull'),material('shove')).resonance).toBe('hook-execution');
    expect(fuseCards(material('shove'),material('pull')).resonance).toBe('shadow-step');
    expect(matchResonance(material('storm-shroud'),material('shear-wind'))).toBe('tidal-push');
  });
});

describe.each([false,true])('resonance execution, Mythic=%s', mythic => {
  it('ignites the wall or unit collision landing cross and adds a distinct 4 or 8 damage hit', () => {
    const state=setup(fused('ember-impact',mythic),enemy('target',2,1),enemy('obstacle',3,1),enemy('off',4,2));
    const preview=cast(state,pos(2,1));
    expect(preview.events.filter(e => e.kind==='resonance')).toHaveLength(1);
    expect(preview.events).toContainEqual({kind:'damage',unitId:'target',amount:mythic?8:4});
    for (const p of [pos(2,1),pos(1,1),pos(2,0),pos(2,2),pos(3,1)]) expect(tileAt(state,p)).toBe('FIRE');
    expect(state.units[3].hp).toBe(120);
  });
  it('chills before the push and doubles the physical unit collision even when frost is the second material', () => {
    const state=setup(fused('frost-ram',mythic),enemy('target',2,1),enemy('obstacle',3,1));
    const events=cast(state,pos(2,1)).events;
    expect(events.findIndex(e => e.detail==='SHATTER')).toBeLessThan(events.findIndex(e => e.kind==='collision'));
    expect(events).toContainEqual(expect.objectContaining({kind:'collision',amount:10}));
    expect(state.units[1].status?.chill).toBe(mythic?2:1);
  });
  it('arms a piercing attack on landing and consumes it once even without a Pierce sigil', () => {
    let card=fuseCards(imprintCard(material('dash'),'RETAIN'),material('strike'));
    if (mythic) card=elevateCard(card);
    const state=setup(card,enemy('target',3,1));
    state.units[1].block=50;
    cast(state,pos(3,0));
    expect([state.units[1].hp,state.units[1].block,state.landingStrike]).toEqual([120-7-(mythic?8:4),50,undefined]);
  });
  it('uses the Block actually available when the strike resolves', () => {
    const state=setup(fused('aegis-edge',mythic));
    getHero(state).block=3;
    cast(state,getHero(state).pos);
    expect([getHero(state).block,state.units[1].hp]).toEqual([10,120-7-(mythic?6:3)]);
  });
  it('executes only a foe that was actually pulled adjacent and directly struck', () => {
    const state=setup(fused('hook-execution',mythic),enemy('target',3,1),enemy('off',4,2));
    cast(state,pos(3,1));
    expect(state.units[1].pos).toEqual(pos(2,1));
    expect(state.units.slice(1).map(e=>e.hp)).toEqual([120-12-(mythic?12:6),120]);
  });
  it('adds Poison stacks before triggering Detonate on the enemy and its neighbors', () => {
    const state=setup(fused('venom-flare',mythic),enemy('target',3,1),enemy('neighbor',3,0));
    state.units[1].status={poison:3};
    const events=cast(state,pos(3,1)).events;
    const start=events.findIndex(e=>e.kind==='resonance');
    expect(events[start+1]).toMatchObject({kind:'reaction',detail:'DETONATE'});
    expect(events[start+2]).toMatchObject({kind:'damage',amount:mythic?14:10});
    expect(state.units[2].hp).toBeLessThanOrEqual(120-(mythic?14:10));
  });
  it('strips Block beyond the local frost reaction along connected conduits, excluding an isolated branch', () => {
    const state=setup(fused('storm-circuit',mythic),enemy('target',3,1),enemy('terminal',4,0),enemy('isolated',0,2));
    for (const p of [pos(4,1),pos(4,0),pos(0,2)]) setTerrain(state,p,'SHOCK');
    state.units[2].block=state.units[3].block=60;
    cast(state,pos(3,1));
    expect([state.units[2].block,state.units[2].hp,state.units[3].block]).toEqual([0,120-(mythic?4:2),60]);
  });
  it('launches the newly summoned piece immediately, before any catalyst push can target it', () => {
    const state=setup(fused('launch-rig',mythic),enemy('safe',4,2));
    const events=cast(state,pos(2,1)).events;
    const rig=state.units.at(-1)!;
    expect(rig.pos).toEqual(pos(4,1));
    expect(events.filter(e=>e.kind==='move' && e.unitId===rig.id)).toHaveLength(2);
    expect(rig.hp).toBe(rig.maxHp-(mythic?4:0));
  });
  it('activates existing and new turrets on summon without progressing end-of-turn hazards', () => {
    const state=setup(fused('overclock',mythic),enemy('target',4,1));
    const existing=summonConstruct(state,pos(0,1),'turret')!;
    setTerrain(state,existing.pos,'FIRE');
    cast(state,pos(2,1));
    expect(state.units[1].hp).toBe(120-(mythic?16:8));
    expect(existing.hp).toBe(existing.maxHp);
  });
  it('counts the current card toward three and resets the count each turn', () => {
    const state=setup(fused('flow',mythic));
    const flow=state.hand[0], zero=material('measured-breath'), hero=getHero(state);
    state.hand=[zero,zero,flow];
    cast(state,hero.pos); cast(state,hero.pos);
    const energy=state.energy;
    const forecast=cast(state,hero.pos);
    expect(forecast.events.filter(e=>e.kind==='resonance')).toHaveLength(1);
    expect(state.energy-energy).toBe(mythic?3:2);
    endTurn(state);
    state.hand=[flow];
    expect(cast(state,hero.pos).events.some(e=>e.kind==='resonance')).toBe(false);
  });
  it('pushes each surviving foe struck in the row, including foes on the opposite side of the hero', () => {
    const state=setup(fused('tidal-push',mythic),enemy('left',0,1),enemy('right',3,1),enemy('off',3,2));
    const events=cast(state,pos(3,1)).events;
    expect(events).toContainEqual(expect.objectContaining({kind:'collision',unitId:'left',detail:'wall'}));
    expect(state.units[2].pos).toEqual(pos(4,1));
    expect(state.units[3].hp).toBe(120);
  });
  it('always grants the free step from a Shadow card, including a frontal hit that makes no backstab', () => {
    const card=fuseCards(material('shove'),material('pull'));
    const state=setup(mythic?elevateCard(card):card);
    state.freeSteps=0;
    const preview=cast(state,pos(2,1));
    expect(preview.events.some(e=>e.kind==='backstab')).toBe(false);
    expect(state.freeSteps).toBe(mythic?2:1);
  });
  it('applies one set of improved same-card effects at the original cost', () => {
    const card=fused('twinned',mythic),state=setup(card);
    expect(card.cost).toBe(1);
    const events=cast(state,pos(2,1)).events;
    expect(events.filter(e=>e.kind==='damage')).toHaveLength(1);
    expect(state.units[1].hp).toBe(120-(mythic?14:11));
  });
  it('caps the cost at 3, draws, adds damage once and shares a single Echo gate', () => {
    const card=fused('colossus',mythic),state=setup(card,enemy('target',3,1)),hero=getHero(state);
    state.drawPile=Array.from({length:8},()=>material('guard'));
    expect(card.cost).toBe(3);
    const events=cast(state,hero.pos).events;
    expect(state.echoTurn).toBe(state.turn);
    expect(events.filter(e=>e.kind==='play')).toHaveLength(1);
    expect(events.filter(e=>e.kind==='resonance')).toHaveLength(1);
    expect(state.units[1].hp).toBe(120-18-(mythic?8:4)-10);
    expect(state.hand).toHaveLength(mythic?4:3);
  });
});

it('applies the tuning fork only to resonance damage and leaves a non-resonant strike unchanged', () => {
  const state=setup(fused('twinned'));
  state.relics.push('resonance-fork');
  cast(state,pos(2,1));
  expect(state.units[1].hp).toBe(108); // 7 base + floor(4 × 1.35)
  state.hand=[material('strike')];
  cast(state,pos(2,1));
  expect(state.units[1].hp).toBe(101);
});

it('keeps the landing attack for a later card when movement resolves after the hit', () => {
  const hybrid=fuseCards(imprintCard(material('strike'),'RETAIN'),material('dash'));
  const state=setup(hybrid,enemy('target',2,1));
  cast(state,pos(2,1));
  expect(state.landingStrike).toBe(4);
  state.units[1].block=40;
  state.hand=[material('stone-needle')];
  const hero=getHero(state);
  state.units[1].pos=pos(hero.pos.x===4?3:hero.pos.x+1,hero.pos.y);
  const original=state.units[1].hp;
  cast(state,state.units[1].pos);
  expect(state.landingStrike).toBeUndefined();
  expect(original-state.units[1].hp).toBe(12);
  expect(state.units[1].block).toBe(40);
});

it('does not Overclock existing devices if the summon catalyst cannot place a new unit', () => {
  const card=fuseCards(material('charge-key'),material('hand-turret'));
  expect(card.resonance).toBe('overclock');
  const state=setup(card,enemy('target',4,1)), hero=getHero(state);
  const turret=summonConstruct(state,pos(2,1),'turret')!;
  for(let y=0;y<3;y++) for(let x=0;x<5;x++) {
    const distance=Math.abs(x-hero.pos.x)+Math.abs(y-hero.pos.y);
    if(distance>=1 && distance<=2 && !state.units.some(u=>u.pos.x===x && u.pos.y===y)) {
      state.units.push(enemy('obstacle-'+x+'-'+y,x,y));
    }
  }
  const events=cast(state,turret.pos).events;
  expect(events.some(e=>e.kind==='summon'||e.kind==='resonance')).toBe(false);
  expect(turret.charge).toBe(1);
  expect(state.units[1].hp).toBe(120);
});

it('gives just one energy refund and one resonance trigger when Echo repeats a third-card Flow', () => {
  const flow=imprintCard(fused('flow'),'ECHO'),state=setup(flow);
  state.hand=[material('guard'),material('guard'),flow];
  const hero=getHero(state);
  cast(state,hero.pos);cast(state,hero.pos);
  const before=state.energy;
  const events=cast(state,hero.pos).events;
  expect(state.energy-before).toBe(3); // Echo repeats the energy material; the conditional refund happens once.
  expect(events.filter(e=>e.kind==='resonance')).toHaveLength(1);
});

it('does not apply the tuning fork to the ordinary material push accompanying a launched construct', () => {
  // Both the initial launch and the separate catalyst push collide with the edge.
  const card=fuseCards(material('loose-core'),material('rail-nudge'));
  const state=setup(card,enemy('safe',4,2));
  state.relics.push('resonance-fork');
  const events=cast(state,pos(1,0)).events;
  const core=state.units.at(-1)!;
  expect(events.filter(e=>e.kind==='collision')).toHaveLength(2);
  expect(events.filter(e=>e.kind==='damage' && e.unitId===core.id).map(e=>e.amount)).toEqual([4,1,3]);
});
