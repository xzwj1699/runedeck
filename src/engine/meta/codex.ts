import { charms } from '../charms/catalog';
import { allCards } from '../cards/catalog';
import { resonances } from '../cards/resonances';
import { sigilIds, sigils } from '../cards/sigils';
import { enemies } from '../combat/enemies/catalog';
import { reactionNames } from '../elements';
import { heroCatalog } from '../heroes';
import { relics } from '../relics/catalog';
import type { Reaction, Text } from '../types';

export type CodexCategory = 'card' | 'relic' | 'sigil' | 'reaction' | 'enemy' | 'resonance' | 'charm';
export interface CodexEntry {
  key: string;
  id: string;
  category: CodexCategory;
  name: Text;
  description: Text;
}
export const codexKey = (category: CodexCategory, id: string) => category + ':' + id;
const entry = (category: CodexCategory,id: string,name: Text,description: Text): CodexEntry =>
  ({ key:codexKey(category,id),id,category,name,description });

const reactions: Record<Reaction, Text> = {
  MELT:{zh:'烈焰与冰霜相遇。清空目标冰缓，并造成额外 10 点伤害。',en:'Fire meets Frost. Clear Chill and deal 10 bonus damage to the target.'},
  SUPERCONDUCT:{zh:'冰霜与导电相遇。清空目标及十字邻格所有单位的格挡，施加 2 层易伤。',en:'Frost meets Shock. Strip all Block and apply 2 Vulnerable in a cross.'},
  DETONATE:{zh:'烈焰与毒沼相遇。消耗目标的中毒层数，对目标和十字邻格造成层数两倍的伤害。',en:'Fire meets Poison. Consume the target’s Poison and deal twice its stacks in a cross.'},
  OVERLOAD:{zh:'烈焰与导电相遇。对十字范围造成 6 点伤害，并向外击退相邻单位 1 格。',en:'Fire meets Shock. Deal 6 in a cross and push adjacent units one tile outward.'},
  SHATTER:{zh:'冰霜地形或冰缓单位卷入碰撞时，碰撞伤害翻倍。',en:'A collision involving Frost terrain or a Chilled unit doubles the impact damage.'},
};

export const codexEntries: CodexEntry[] = [
  ...allCards.map(card => {
    const hero = card.hero === 'neutral' ? { zh:'中立',en:'Neutral' } : heroCatalog[card.hero].name;
    const cost = card.xCost ? 'X' : String(card.cost);
    const sigilNames = card.sigils.map(id => sigils[id].name);
    return entry('card',card.id,card.name,{
      zh: hero.zh + ' · ' + cost + ' 费。' + card.description.zh + sigilNames.map(n=>' ✧ '+n.zh).join(''),
      en: hero.en + ' · ' + cost + ' Energy. ' + card.description.en + sigilNames.map(n=>' ✧ '+n.en).join(''),
    });
  }),
  ...charms.map(c=>entry('charm',c.id,c.name,c.description)),
  ...relics.map(r=>entry('relic',r.id,r.name,r.description)),
  ...sigilIds.map(id=>entry('sigil',id,sigils[id].name,sigils[id].description)),
  ...resonances.map(r => entry('resonance',r.id,r.name,{
    zh: r.recipe.zh + '。' + r.description.zh, en: r.recipe.en + '. ' + r.description.en,
  })),
  ...(Object.keys(reactions) as Reaction[]).map(id=>entry('reaction',id,reactionNames[id],reactions[id])),
  ...enemies.map(enemy => {
    const moves = [...enemy.pattern,...(enemy.phaseTwo ?? [])].map(i=>i.name);
    return entry('enemy',enemy.id,enemy.name,{
      zh:'第 '+enemy.act+' 幕 · '+enemy.hp+' 生命。'+enemy.lore.zh+' '+moves.map(n=>n.zh).join(' / '),
      en:'Act '+enemy.act+' · '+enemy.hp+' HP. '+enemy.lore.en+' '+moves.map(n=>n.en).join(' / '),
    });
  }),
];

const fold = (s: string) => s.normalize('NFKC').toLowerCase();
const searchable = codexEntries.map(row => ({ row, text:fold([row.id,row.name.zh,row.name.en,row.description.zh,row.description.en].join(' ')) }));

export function searchCodex(query: string, category?: CodexCategory): CodexEntry[] {
  const terms = fold(query).trim().split(/\s+/).filter(Boolean);
  return searchable.filter(({row,text}) => (!category || row.category === category) && terms.every(term=>text.includes(term))).map(match=>match.row);
}
