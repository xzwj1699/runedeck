import { artificerStarterDeck } from './cards/artificer';
import { chronobladeStarterDeck } from './cards/chronoblade';
import { elementalistStarterDeck } from './cards/elementalist';
import type { Card, HeroId } from './cards/types';
import { starterDeck } from './cards/vanguard';
import { starterRelics } from './relics/catalog';
import type { Text } from './types';

export interface HeroDef {
  id: HeroId;
  name: Text;
  lore: Text;
  maxHp: number;
  starterRelic: string;
  starterDeck: () => Card[];
}

export const heroCatalog: Record<HeroId, HeroDef> = {
  vanguard: {
    id: 'vanguard', name: { zh: '阵纹剑士', en: 'Vanguard' }, maxHp: 64,
    lore: { zh: '回廊的守剑人以棋盘为砧。将敌人推向墙角，借撞击之力叠起护甲。',
      en: 'The gallery’s sword-keeper treats the board as an anvil. Drive foes into walls to build a defense.' },
    starterRelic: starterRelics.vanguard, starterDeck,
  },
  elementalist: {
    id: 'elementalist', name: { zh: '元素织者', en: 'Elementalist' }, maxHp: 58,
    lore: { zh: '炉心的最后一名织工把霜线与火线并缀。先在地面留下底色，再用异元素触发反应。',
      en: 'The crucible’s last weaver braids frost with flame. Prime a tile with one element, then trigger a reaction with another.' },
    starterRelic: starterRelics.elementalist, starterDeck: elementalistStarterDeck,
  },
  artificer: {
    id: 'artificer', name: { zh: '秘术机关师', en: 'Artificer' }, maxHp: 62,
    lore: { zh: '巡修师背着一座折叠工坊。将炮台对准敌阵，推送爆芯，或为机关上弦以提高输出。',
      en: 'A traveling mechanic carries a folding workshop. Sight turrets down a lane, deliver explosive cores, or wind up your machines.' },
    starterRelic: starterRelics.artificer, starterDeck: artificerStarterDeck,
  },
  chronoblade: {
    id:'chronoblade',name:{zh:'时序影刃',en:'Chronoblade'},maxHp:62,
    lore:{zh:'时序影刃曾看守星盘的擒纵轮。移动时留下残影，让下一刀从多个方向落下，也可回溯到影中避开敌方预告。',
      en:'Once the keeper of the astrolabe’s escapement, the Chronoblade leaves afterimages in motion. Strike from several angles or rewind to evade an announced attack.'},
    starterRelic:starterRelics.chronoblade,starterDeck:chronobladeStarterDeck,
  },
};

export const heroes: HeroDef[] = Object.values(heroCatalog);
