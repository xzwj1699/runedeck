import { expect, it } from 'vitest';
import { createCombat } from '../engine/combat/state';
import { boardView } from './boardView';
import { validTargets,playCard } from '../engine/combat/resolver';
import { keywordBody } from './cardKeywords';
import { handView } from './handView';

it('labels 15 focusable board targets and preserves coordinates across languages', () => {
  const state = createCombat(28);
  for (const lang of ['zh', 'en'] as const) {
    const html = boardView(state, lang);
    expect(html.match(/data-cell="/g)).toHaveLength(15);
    expect(html).toContain('A1');
    expect(html).toContain('E3');
    expect(html).toContain(state.units[0].name[lang]);
    expect(html).toContain(state.units[1].intent!.name[lang]);
  }
});

it('keeps unaffordable cards inspectable with the keyboard while the resolver rejects their casts', () => {
  const state=createCombat(28);
  state.energy=0;
  const {hand}=state,html=handView(hand,state.energy,'zh');
  expect(html.match(/data-card="/g)).toHaveLength(hand.length);
  expect(html.match(/data-unaffordable/g)).toHaveLength(hand.filter(c=>c.cost>0).length);
  expect(html).not.toContain(' disabled');
  expect(html).toContain('<kbd>1</kbd>');
  const index=hand.findIndex(c=>c.cost>0);
  expect(keywordBody(hand[index],'zh')).toContain('data-keyword="range:');
  expect(validTargets(state,index)).toEqual([]);
  expect(playCard(state,index,state.units[1].pos)).toBe(false);
});
