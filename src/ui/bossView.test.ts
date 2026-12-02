import { describe,expect,it } from 'vitest';
import { astralMirrors,astralPhase,laserTiles } from '../engine/combat/bosses/astral';
import { openingFloor } from '../engine/combat/bosses/openingWard';
import { chainDisplaced } from '../engine/combat/bosses/chain';
import { loomPaint } from '../engine/combat/bosses/loom';
import { sovereignForecast } from '../engine/combat/bosses/sovereign';
import { enemies,enemyCatalog,makeEnemy } from '../engine/combat/enemies/catalog';
import { endTurn } from '../engine/combat/resolver';
import { createCombat } from '../engine/combat/state';
import { WIDTH } from '../engine/grid';
import { battleView } from './battleView';
import { boardView } from './boardView';
import { bossBoard } from './bossBoard';
import { bossIntro,bossLawView } from './bossView';
import { tokenArt } from './runes';

const bossDefs=enemies.filter(e=>e.rank==='boss');
function setup(id:string) {
  const def=enemyCatalog.get(id)!;
  const state=createCombat(91,{enemies:[makeEnemy(def,{x:3,y:1})]});
  return {state,boss:state.units.find(u=>u.boss)!};
}

describe('boss introductions and persistent rule badges',()=>{
  it.each(bossDefs)('$id supplies a localized counter, live HP and the exact applicable opening floor',def=>{
    const {state,boss}=setup(def.id);
    for(const lang of ['zh','en'] as const) {
      const floor=def.id==='rift-sovereign'?sovereignForecast(state,boss).floor:openingFloor(state,boss);
      const ward=(lang==='zh'?'本回合生命下限 ':'HP floor this turn ')+floor;
      const intro=bossIntro(state,boss,lang),law=bossLawView(state,boss,lang);
      expect(intro).toContain(def.name[lang]);
      expect(intro).toContain(ward);
      expect(law).toContain(ward);
      expect(law).toContain('aria-valuenow="'+boss.hp+'"');
      expect(law).toContain('aria-controls="boss-law-text"');
      expect(law).toContain('data-law-text hidden');
      expect(battleView(state,def.act,lang,true)).toContain('data-boss-intro="'+def.id+'"');
      const resumed=battleView(state,def.act,lang);
      expect(resumed).toContain('data-boss-law="'+def.id+'"');
      expect(resumed).not.toContain('data-boss-intro');
    }
    state.turn=2;
    if(def.id!=='rift-sovereign') expect(bossLawView(state,boss,'en')).not.toContain('HP floor this turn');
  });

  it('gives each encounter a distinct procedural silhouette and renders both the mirror and furnace core as objects',()=>{
    expect(new Set(bossDefs.map(b=>tokenArt(b.id,false))).size).toBe(7);
    expect(tokenArt('star-mirror',false)).not.toBe(tokenArt('sigil-mirror',false));
    expect(tokenArt('element-core',false)).not.toBe(tokenArt('raider',false));
  });
});

describe('live board mechanisms',()=>{
  it('removes the actual beam and every traversed tile as soon as a mirror is pushed off-axis',()=>{
    const {state,boss}=setup('astral-grandmaster');
    const beam=laserTiles(state,boss);
    expect(beam.length).toBeGreaterThan(0);
    const html=boardView(state,'zh');
    expect(html).toContain('data-star-laser');
    expect(html.match(/data-laser-cell/g)).toHaveLength(beam.length);
    expect(html).toContain('回合末 16 伤害');
    const [a,b]=astralMirrors(state,boss);
    if(a.pos.y===b.pos.y) a.pos.y=(a.pos.y+1)%3; else a.pos.x=(a.pos.x+1)%5;
    expect(boardView(state,'en')).not.toContain('data-star-laser');
    expect(boardView(state,'en')).not.toContain('data-laser-cell');
    boss.phase=2;
    astralPhase(state,boss);
    const board=bossBoard(state,boss,'en');
    for(const p of boss.seals!) expect(board.marks.get(p.y*WIDTH+p.x)).toContainEqual(expect.objectContaining({label:expect.stringContaining('Celestial seal')}));
    expect(boardView(state,'en').match(/data-seal-cell/g)).toHaveLength(2);
  });

  it('renders live opposite auras and three charge pips with both text and fill values',()=>{
    const {state,boss}=setup('twin-crucible');
    const core=state.units.find(u=>u.templateId==='element-core')!;
    expect(core.polarity).not.toBe(boss.polarity);
    const initial=boardView(state,'en');
    expect(initial).toContain('data-polarity="FIRE"');
    expect(initial).toContain('data-polarity="FROST"');
    expect(initial).toContain('Solar · Fire');
    expect(bossLawView(state,boss,'en').match(/data-filled="false"/g)).toHaveLength(3);
    endTurn(state);
    expect(bossLawView(state,boss,'zh')).toContain('蓄能 1/3');
    expect(bossLawView(state,boss,'en').match(/data-filled="true"/g)).toHaveLength(1);
    expect(bossLawView(state,boss,'en')).toContain('Lunar · Frost');
  });

  it('marks exactly the shackled row and clears it when the anchor snaps',()=>{
    const {state,boss}=setup('chain-warden');
    expect(boardView(state,'en').match(/data-chain-cell/g)).toHaveLength(5);
    state.playerAction=true;
    chainDisplaced(state,boss,{x:4,y:1});
    expect(boardView(state,'en')).not.toContain('data-chain-cell');
  });

  it('uses the connected mesh and removes the junction as soon as matching terrain breaks it',()=>{
    const {state,boss}=setup('voltaic-loom');
    const view=boardView(state,'en');
    expect(view.match(/data-mesh-cell/g)).toHaveLength(15);
    expect(view.match(/data-junction-cell/g)).toHaveLength(1);
    state.playerAction=true;
    loomPaint(state,boss.circuitNode!,'FROST');
    expect(boardView(state,'zh')).not.toContain('data-junction-cell');
    expect(bossLawView(state,boss,'zh')).toContain('铜网断路');
  });

  it('shows the time rift, shift strip and anchor on their real squares, removing the strip after locking',()=>{
    const chrono=setup('chrono-maw');
    expect(boardView(chrono.state,'en')).toContain('data-time-rift-cell');
    const {state,boss}=setup('rift-sovereign');
    const view=boardView(state,'zh'),law=sovereignForecast(state,boss);
    expect(view).toContain('data-rift-astrolabe');
    expect(view.match(/data-rewrite-cell/g)).toHaveLength(law.strip.length);
    expect(view.match(/data-anchor-cell/g)).toHaveLength(1);
    boss.riftClaimTurn=state.turn;
    expect(boardView(state,'zh')).not.toContain('data-rewrite-cell');
    expect(bossLawView(state,boss,'en')).toContain('Astrolabe locked');
  });
});
