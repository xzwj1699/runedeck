import {afterEach,expect,it,vi} from 'vitest';
import {createCombat} from '../engine/combat/state';
import {createPuzzleBattle} from '../engine/puzzles/catalog';
import {battleView} from './battleView';
import {cardRulesText} from './cardRules';
import {keywordBody} from './cardKeywords';
import {dockBattlePanels} from './desktopBattle';
import {escape} from './i18n';

afterEach(()=>vi.unstubAllGlobals());

it.each([0,1,5,11])('reserves a row of cards for a hand of %i and retains every shortcut',length=>{
  const state=createCombat(6),card=state.hand[0];
  state.hand=Array.from({length},()=>card);
  const view=battleView(state,1,'zh');
  expect(view).toContain('--hand-count:'+Math.max(1,length)+'"');
  expect([...view.matchAll(/data-card="(\d+)"/g)].map(match=>Number(match[1])))
    .toEqual(Array.from({length},(_,i)=>i));
  expect(view.match(/id="card-keyword-details"/g)).toHaveLength(1);
  if(length===11) for(const hotkey of ['0','-']) expect(view).toContain('<kbd>'+hotkey+'</kbd>');
  for(const target of ['data-battle-sidebar','data-battle-hand','data-keywords-home','data-keywords-dock',
    'data-context-home','data-context-dock','data-turn-reset','data-end']) expect(view).toContain(target);
});

it.each(['zh','en'] as const)('reveals the complete fused card wording and every rule in %s',lang=>{
  const card=createPuzzleBattle('p16').hand[0];
  const body=keywordBody(card,lang);
  expect(body).toContain('<p data-hand-card-details>'+escape(cardRulesText(card,lang))+'</p>');
  for(const key of ['range:'+card.range,...card.sigils.map(s=>'sigil:'+s),'resonance:'+card.resonance]){
    expect(body).toContain('data-keyword="'+key+'"');
  }
});

it('moves the existing law, glossary and expanded report between layouts without resetting keyboard focus',()=>{
  class Node {
    parentElement?:Node;
    nextElementSibling?:Node;
    focused=vi.fn();
    contains(child:Node){return child===this;}
    focus(options:FocusOptions){this.focused(options);}
    after=vi.fn((node:Node)=>{
      node.parentElement=this.parentElement;
      this.nextElementSibling=node;
    });
    append=vi.fn((node:Node)=>{node.parentElement=this;});
  }
  const entries=['[data-battle-context]','[data-context-home]','[data-context-dock]',
    '[data-card-keywords]','[data-keywords-home]','[data-keywords-dock]','[data-enemy-summary]','[data-battle-sidebar]','.arena'];
  const nodes=Object.fromEntries(entries.map(key=>[key,new Node()]));
  const panel=nodes['[data-card-keywords]'],context=nodes['[data-battle-context]'],report=nodes['[data-enemy-summary]'];
  const table={querySelector:(selector:string)=>nodes[selector]};
  const root={querySelector:()=>table} as unknown as HTMLElement;
  vi.stubGlobal('document',{activeElement:panel});
  vi.stubGlobal('HTMLElement',Node);
  dockBattlePanels(root,true);
  expect(nodes['[data-context-dock]'].after.mock.calls[0]?.[0]===context).toBe(true);
  expect(nodes['[data-keywords-dock]'].after.mock.calls[0]?.[0]===panel).toBe(true);
  expect(nodes['[data-battle-sidebar]'].append.mock.calls[0]?.[0]===report).toBe(true);
  expect(panel.focused).toHaveBeenCalledWith({preventScroll:true});
  dockBattlePanels(root,true);
  expect(panel.focused).toHaveBeenCalledTimes(1);
  expect(nodes['[data-battle-sidebar]'].append).toHaveBeenCalledTimes(1);
  dockBattlePanels(root,false);
  expect(nodes['[data-context-home]'].after.mock.calls[0]?.[0]===context).toBe(true);
  expect(nodes['[data-keywords-home]'].after.mock.calls[0]?.[0]===panel).toBe(true);
  expect(nodes['.arena'].after.mock.calls[0]?.[0]===report).toBe(true);
  expect(panel.focused).toHaveBeenCalledTimes(2);
});
