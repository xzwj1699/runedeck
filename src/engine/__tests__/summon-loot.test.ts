import { describe, expect, it } from 'vitest';
import { imprintCard } from '../cards/fusion';
import { vanguardCards } from '../cards/vanguard';
import { enemyCatalog, makeEnemy } from '../combat/enemies/catalog';
import { galleryTiles } from '../combat/gallery';
import { previewCardPlay } from '../combat/preview';
import { endTurn, playCard } from '../combat/resolver';
import { createCombat, getHero } from '../combat/state';
import { setTerrain } from '../elements';

const warden = () => makeEnemy(enemyCatalog.get('monolith-warden')!, { x: 4, y: 1 });
const markedPull = imprintCard(vanguardCards.find(card => card.id === 'pull')!, 'LEECH');
const relics = ['hunters-pouch', 'menders-thread'];

describe('summoned enemy rewards', () => {
  it('keeps repeated Warden pillar deaths in the log without farming gold or healing', () => {
    const s = createCombat(1, { enemies: [warden()], tiles: galleryTiles, relics });
    const hero = getHero(s);
    hero.hp -= 15;
    for (let turn = 0; turn < 40 && s.outcome === 'active'; turn++) endTurn(s);
    const deadPillars = s.units.filter(u => u.templateId === 'rock-pillar' && !u.hp);
    expect(deadPillars.length).toBeGreaterThan(1);
    expect(deadPillars.every(u => s.log.some(e => e.kind === 'death' && e.unitId === u.id))).toBe(true);
    expect(s.log.filter(e => e.kind === 'relic' && relics.includes(e.detail ?? ''))).toHaveLength(0);
    expect(s.bonusGold ?? 0).toBe(0);
    expect(hero.hp).toBeLessThanOrEqual(hero.maxHp - 15);
  });

  it('pulling a summoned pillar into a chasm earns neither kill loot nor Leech', () => {
    const s = createCombat(65, { enemies: [warden()], deck: [markedPull], relics });
    const hero = getHero(s);
    hero.hp -= 10;
    endTurn(s);
    const pillar = s.units.find(u => u.templateId === 'rock-pillar')!;
    setTerrain(s, { x: 2, y: 1 }, 'CHASM');
    const preview = previewCardPlay(s, 0, pillar.pos)!;
    expect(preview.units.find(u => u.id === pillar.id)?.lethal).toBe(true);
    expect(preview.goldDelta).toBe(0);
    expect(playCard(s, 0, pillar.pos)).toBe(true);
    expect([pillar.hp, s.bonusGold ?? 0, hero.hp]).toEqual([0, 0, hero.maxHp - 10]);
  });

  it('the same card killing an original enemy grants chasm bounty, Hunter Pouch, Mender Thread and Leech', () => {
    const enemy = makeEnemy(enemyCatalog.get('raider')!, { x: 3, y: 1 });
    const s = createCombat(65, { enemies: [enemy], deck: [markedPull], relics });
    const hero = getHero(s);
    hero.hp -= 10;
    setTerrain(s, { x: 2, y: 1 }, 'CHASM');
    expect(playCard(s, 0, s.units[1].pos)).toBe(true);
    expect([s.units[1].hp, s.bonusGold, hero.hp]).toEqual([0, 9, hero.maxHp - 5]);
  });
});
