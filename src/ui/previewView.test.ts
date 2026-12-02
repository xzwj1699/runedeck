import { describe, expect, it } from 'vitest';
import { createGalleryCombat, galleryTiles } from '../engine/combat/gallery';
import { previewCardPlay } from '../engine/combat/preview';
import { terrainRunes } from '../engine/cards/terrainRunes';
import { reactionNames, tileNames } from '../engine/elements';
import { boardView } from './boardView';
import { previewView } from './previewView';
import { vanguardCards } from '../engine/cards/vanguard';
import { startLesson } from '../engine/tutorial/lesson';

describe('visible combat forecast', () => {
  it('shows damage in resolution order before the shove, spike and wall hit land', () => {
    const state = startLesson('shove').battle;
    const preview = previewCardPlay(state, 0, {x:3,y:1})!;
    expect(previewView(state, preview, 'zh').summary).toContain('生命 13→0 (4 + 5 + 4)');
    expect(previewView(state, preview, 'en').summary).toContain('HP 13→0 (4 + 5 + 4)');
  });

  it('names all eight terrains in both languages and includes the occupied tile in the accessible name', () => {
    const state = createGalleryCombat(2026);
    for (const lang of ['zh','en'] as const) {
      const html = boardView(state, lang);
      for (const tile of new Set(galleryTiles)) {
        expect(html).toContain('data-terrain="' + tile + '"');
        expect(html).toContain(tileNames[tile][lang]);
      }
      expect(html).toContain('data-hp="' + state.units[0].hp + '"');
    }
  });

  it('prints the actual zero HP loss when a shield absorbs the full hit', () => {
    const state = createGalleryCombat(11), foe = state.units[1];
    foe.block=99;
    state.units[0].pos={x:foe.pos.x-1,y:foe.pos.y};
    state.hand=[vanguardCards[0]];
    const forecast=previewCardPlay(state,0,foe.pos)!;
    expect(previewView(state,forecast,'zh').summary).toContain(foe.name.zh+' 生命 '+foe.hp+'→'+foe.hp);
  });

  it('describes reaction, condition and terrain changes where the player aimed', () => {
    const state = createGalleryCombat(5), enemy = state.units[1];
    state.hand = [terrainRunes[0]];
    enemy.status = { chill: 2 };
    const preview = previewCardPlay(state, 0, enemy.pos)!;
    for (const lang of ['zh','en'] as const) {
      const view = previewView(state, preview, lang);
      expect(view.summary).toContain(reactionNames.MELT[lang]);
      expect(view.summary).toContain('2→0');
      expect(view.badges.get(8)?.join(' ')).toContain(reactionNames.MELT[lang]);
      for (const delta of preview.tiles) expect(view.summary).toContain(tileNames[delta.before][lang] + '→' + tileNames[delta.after][lang]);
    }
  });

  it('projects each movement step and the resulting lethal collision on its actual tile', () => {
    const state = createGalleryCombat(6);
    const shove = vanguardCards.find(c => c.effects.some(e => e.kind === 'PUSH' && e.amount >= 2))!;
    state.hand = [shove];
    const enemy = state.units[1];
    state.tiles.fill('NORMAL');
    enemy.pos = { x:3, y:1 };
    state.units[0].pos = { x:2, y:1 };
    enemy.hp = 1 + shove.effects.filter(e => e.kind === 'DAMAGE').reduce((s,e) => s + e.amount, 0);
    const preview = previewCardPlay(state, 0, enemy.pos)!;
    const view = previewView(state, preview, 'zh');
    expect(view.trajectories).toContain('<line x1="350"');
    expect(view.badges.get(9)?.join(' ')).toContain('撞墙 +4');
    expect(view.summary).toContain('D2→E2');
    expect(view.summary).toContain('斩杀');
    expect(view.summary).toContain('能量 ' + state.energy + '→' + (state.energy + preview.energyDelta));
  });
});
