import {describe,expect,it} from 'vitest';
import {createPuzzleBattle} from '../engine/puzzles/catalog';
import {previewCardPlay} from '../engine/combat/preview';
import {playCard} from '../engine/combat/resolver';
import {endTurn} from '../engine/combat/resolver';
import {captureTurnStart,resetTurn} from '../engine/combat/turnReset';
import {createCombat} from '../engine/combat/state';
import {cardKeywords,keywordBody} from './cardKeywords';
import {battleView} from './battleView';

describe('contextual rules at the table',()=>{
  it('uses the real fused range, sigil, resonance and effect language; the relic modifies the effective melee rule',()=>{
    const card=createPuzzleBattle('p16').hand[0];
    for(const [lang,pierce,resonance] of [['zh','穿甲','影袭突进'],['en','Pierce','Blinkblade']] as const){
      const terms=cardKeywords(card,lang);
      expect(terms.find(t=>t.id==='sigil:PIERCE')?.name).toBe(pierce);
      expect(terms.find(t=>t.id==='resonance:blink-blade')?.name).toBe(resonance);
      expect(terms.find(t=>t.id==='range:RANGED_2_4')?.rule).toMatch(/2[–-]4/);
      expect(new Set(terms.map(term=>term.id)).size).toBe(terms.length);
    }
    expect(keywordBody({...card,range:'MELEE'},'zh',['longhaft-rune'])).toContain('贴身1→2');
  });
  it('includes intrinsic terrain and status as well as the reaction and status actually caused on the current target',()=>{
    const state=createPuzzleBattle('p12'),p={x:3,y:1};
    expect(keywordBody(state.hand[0],'en')).toContain('data-keyword="status:chill"');
    expect(playCard(state,0,p)).toBe(true);
    const preview=previewCardPlay(state,0,p)!;
    const keys=cardKeywords(state.hand[0],'zh',state.relics,preview).map(term=>term.id);
    expect(keys).toEqual(expect.arrayContaining(['terrain:SHOCK','terrain:FROST','status:vulnerable','reaction:SUPERCONDUCT']));
    expect(keys).not.toContain('status:poison');
  });
  it('keeps the reset action and single battle budget visible across a new turn and explains a legacy missing checkpoint',()=>{
    const state=createCombat();
    captureTurnStart(state);
    const button=(lang:'zh'|'en')=>battleView(state,1,lang).match(/<button type="button" data-turn-reset[^]*?<\/button>/)?.[0]??'';
    expect(button('zh')).toContain('回溯本回合（1/1）');
    expect(button('zh')).not.toContain('disabled');
    const opening=state.turnStart;
    delete state.turnStart;
    expect(button('en')).toContain('Available from the start of next turn');
    expect(button('en')).toContain('disabled');
    state.turnStart=opening;
    expect(resetTurn(state)).toBe(true);
    endTurn(state);
    expect(button('zh')).toContain('回溯本回合（0/1）');
    expect(button('en')).toContain('disabled');
  });
});
