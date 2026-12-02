import { charms } from '../charms/catalog';
import { allCards } from '../cards/catalog';
import { resonances } from '../cards/resonances';
import { sigilIds } from '../cards/sigils';
import { enemies } from '../combat/enemies/catalog';
import { reactionNames } from '../elements';
import { relics } from '../relics/catalog';

export type CodexCategory = 'card' | 'relic' | 'sigil' | 'reaction' | 'enemy' | 'resonance' | 'charm';
export const codexKey = (category: CodexCategory, id: string) => category + ':' + id;

const ids:Record<CodexCategory,readonly string[]>={
  card:allCards.map(c=>c.id), relic:relics.map(r=>r.id), enemy:enemies.map(e=>e.id),
  charm:charms.map(c=>c.id), sigil:sigilIds, resonance:resonances.map(r=>r.id), reaction:Object.keys(reactionNames),
};
export const knownEntryKeys=new Set((Object.keys(ids) as CodexCategory[]).flatMap(kind=>ids[kind].map(id=>codexKey(kind,id))));
