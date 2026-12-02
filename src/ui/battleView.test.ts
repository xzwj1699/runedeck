import { expect, it } from 'vitest';
import { createCombat } from '../engine/combat/state';
import { boardView } from './boardView';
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

it('shows hand hotkeys and disables unaffordable cards', () => {
  const { hand } = createCombat(28);
  const html = handView(hand, 0, 'zh');
  expect(html.match(/data-card="/g)).toHaveLength(hand.length);
  expect(html.match(/ disabled/g)?.length ?? 0).toBe(hand.filter(card => card.cost > 0).length);
  expect(html).toContain('<kbd>1</kbd>');
});
