import { charms } from '../charms/catalog';
import { allCards } from '../cards/catalog';
import { resonances } from '../cards/resonances';
import { sigilIds, sigils } from '../cards/sigils';
import { enemies } from '../combat/enemies/catalog';
import { reactionNames } from '../elements';
import { heroCatalog } from '../heroes';
import { relics } from '../relics/catalog';
import type { Reaction, Text } from '../types';

import { codexKey,type CodexCategory } from './entryKeys';
import { reactions } from './reactionRules';
export { codexKey,type CodexCategory } from './entryKeys';

export interface CodexEntry {
  key: string;
  id: string;
  category: CodexCategory;
  name: Text;
  description: Text;
}
const entry = (category: CodexCategory,id: string,name: Text,description: Text): CodexEntry =>
  ({ key:codexKey(category,id),id,category,name,description });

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
