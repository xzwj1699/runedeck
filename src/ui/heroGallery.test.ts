import { describe,it,expect } from 'vitest';
import { createProfile } from '../engine/meta/profile';
import { heroes } from '../engine/heroes';
import { heroView } from './heroView';

describe.each(['zh','en'] as const)('hero gallery in %s',lang=>{
  it('shows the actual career per hero and two real starting cards for each school',()=>{
    const career=createProfile();
    career.ascension.chronoblade=5;
    const recent={hero:'chronoblade',id:'won',seed:71,act:3,ascension:4,rooms:36,score:901,outcome:'victory'} as const;
    career.history=[recent,{...recent,id:'lost',outcome:'defeat'}];
    const gallery=heroView('vanguard',lang,undefined,career);
    for(const hero of heroes){
      const label=gallery.split('<label class="hero-choice '+hero.id+'"')[1].split('</label>')[0];
      const coreIds=Array.from(label.matchAll(/data-core-card="([^"]+)"/g),match=>match[1]);
      expect(new Set(coreIds).size).toBe(2);
      for(const id of coreIds) expect(label).toContain(hero.starterDeck().find(card=>card.id===id)!.name[lang]);
      expect(label.match(/<svg class="card-art/g)).toHaveLength(2);
      const wins=hero.id==='chronoblade'?1:0;
      expect(label).toContain((lang==='en'?'Wins ':'胜场 ')+wins);
      expect(label).toContain('A'+career.ascension[hero.id]);
    }
  });
});
