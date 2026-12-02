import { describe,expect,it } from 'vitest';
import { cardCatalog } from '../engine/cards/catalog';
import { createCombat,getHero } from '../engine/combat/state';
import { freeStep,freeStepTargets } from '../engine/combat/freeStep';
import { endTurn } from '../engine/combat/resolver';
import { resetTurn } from '../engine/combat/turnReset';
import { triggerRelics } from '../engine/relics/hooks';
import { relics } from '../engine/relics/catalog';
import { relicArt } from './relicArt';
import { relicStrip } from './relicStrip';

describe('the persistent miniature relic strip',()=>{
  it('shows one reachable icon per owned catalog entry with one Tab stop, a shared tooltip and no combat limits between rooms',()=>{
    const ids=relics.map(r=>r.id);
    const html=relicStrip(ids,'zh',undefined,'history');
    expect(html.match(/data-relic-badge=/g)).toHaveLength(ids.length);
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    for(const id of ids) expect(html).toContain(relicArt(id));
    expect(html).toContain('id="relic-tip-history"');
    expect(html).not.toContain('data-relic-triggers');
    expect(relicStrip(['obsolete'],'en')).not.toContain('data-relic-badge=');
  });
  it.each(['zh','en'] as const)('reports the actual once-per-battle collision and rolls the marker back on reset in %s',lang=>{
    const b=createCombat(9,{relics:['iron-bracer']});
    const read=()=>relicStrip(b.relics,lang,b);
    expect(read()).toContain('data-relic-state="ready" data-relic-triggers="0"');
    triggerRelics(b,'onCollision');triggerRelics(b,'onCollision');
    expect(read()).toContain('data-relic-state="spent" data-relic-triggers="1"');
    expect(read()).toContain(lang==='zh'?'本战已触发':'Used this battle');
    expect(read()).toContain('1/1');
    expect(resetTurn(b)).toBe(true);
    expect(read()).toContain('data-relic-state="ready" data-relic-triggers="0"');
  });
  it('reads hourglass and reaction charges independently from the full battle count as turns advance',()=>{
    const b=createCombat(9,{relics:['refracting-hourglass','prism']});
    expect(freeStep(b,freeStepTargets(b)[0])).toBe(true);
    triggerRelics(b,'onReaction');triggerRelics(b,'onReaction');
    const badge=(id:string)=>relicStrip([id],'en',b);
    for(const id of b.relics)expect(badge(id)).toContain('data-relic-state="spent" data-relic-triggers="1"');
    endTurn(b);
    for(const id of b.relics)expect(badge(id)).toContain('data-relic-state="ready" data-relic-triggers="1"');
    triggerRelics(b,'onReaction');
    expect(badge('prism')).toContain('data-relic-triggers="2"');
  });
  it('shows the actual pending crucible material and the consumed forge after compatible cards',()=>{
    const b=createCombat(6,{relics:['pocket-crucible']});
    const guard=cardCatalog.get('guard')!,attack=cardCatalog.get('strike')!;
    triggerRelics(b,'onCardPlay',{card:guard});
    expect(relicStrip(b.relics,'zh',b)).toContain('待配对素材 '+guard.name.zh);
    triggerRelics(b,'onCardPlay',{card:attack});
    expect(relicStrip(b.relics,'en',b)).toContain('Used this battle');
    expect(relicStrip(b.relics,'en',b)).not.toContain('Awaiting a match');
  });
  it('separates equipment with a continuous effect, real belt occupancy and unlimited trigger counts',()=>{
    const b=createCombat(6,{relics:['wide-belt','longhaft-rune','hunters-pouch'],belt:['energy-stone','insight-stone']});
    expect(relicStrip(['wide-belt'],'en',b)).toContain('Occupied belt slots: 2/5');
    expect(relicStrip(['longhaft-rune'],'zh',b)).toContain('已装备');
    expect(relicStrip(['longhaft-rune'],'zh',b)).not.toContain('data-relic-triggers');
    const hero=getHero(b);
    triggerRelics(b,'onKill',{event:{kind:'death',unitId:hero.id}});triggerRelics(b,'onKill');
    expect(relicStrip(['hunters-pouch'],'en',b)).toContain('data-relic-state="count" data-relic-triggers="2"');
  });
});
