import { describe, expect, it } from 'vitest';
import { createCombat } from '../engine/combat/state';
import { intentTiles } from '../engine/combat/enemies/intentGeometry';
import type { Intent } from '../engine/types';
import { boardView, enemiesView } from './boardView';
import { inspectIntent, intentBadge, nextBoardFocus } from './intentView';

describe('keyboard and pointer enemy inspection', () => {
  it('exposes the same localized projection on the keyboard-focusable enemy row and board token', () => {
    const state = createCombat(16);
    const enemy = state.units[1];
    enemy.affix = 'barbed';
    const kinds: Intent['kind'][] = ['line','guard','charge','push','area','sweep','paint','buff','summon','flood','shift','pillar','mirror'];
    for (const kind of kinds) {
      enemy.intent = {kind, direction:'left', name:{zh:'回廊意图',en:'Gallery intent'}, amount:7, range:3, tile:'FROST'};
      for (const lang of ['zh','en'] as const) {
        const info = inspectIntent(state,enemy,lang);
        expect(info.tiles).toEqual(intentTiles(state,enemy).map(p=>p.y*5+p.x));
        expect(info.summary).toContain(lang==='en'?'Barbed':'荆刺');
        const row = enemiesView(state,lang);
        expect(row).toContain('<button type="button" class="enemy-row" data-inspect="'+enemy.id+'"');
        expect(row).toContain(info.summary);
        expect(boardView(state,lang)).toContain(info.summary);
      }
    }
  });
  it('shows the actual attack power, boss phase and a legal arrow-key focus destination at the board edge', () => {
    const state = createCombat(17), enemy=state.units[1];
    enemy.intent={kind:'line',direction:'left',amount:7,range:4,name:{zh:'光束',en:'Ray'}};
    enemy.phase=2;enemy.boss=true;enemy.strength=2;enemy.affix='barbed';
    expect(intentBadge(state,enemy)).toBe('← 9');
    expect(inspectIntent(state,enemy,'en').summary).toContain('Boss · Phase II · Barbed 8');
    expect(nextBoardFocus(0,'arrowup')).toBe(0);
    expect(nextBoardFocus(4,'arrowright')).toBe(4);
    expect(nextBoardFocus(10,'arrowdown')).toBe(10);
    expect(nextBoardFocus(7,'arrowleft')).toBe(6);
  });
});
