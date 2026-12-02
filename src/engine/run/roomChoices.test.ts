import {describe,expect,it} from 'vitest';
import {cardCatalog} from '../cards/catalog';
import {fuseCards,imprintCard} from '../cards/fusion';
import {exitSpentForge,remainingRoomActions} from './roomChoices';
import {claimKey,createRun,forgeElevate,forgeFuse,forgeImprint,rest,upgrade} from './runState';

describe('available camp and forge actions',()=>{
  it.each(['rest','upgrade','gold','fuse'] as const)('commits the single camp action %s and exhausts the room',kind=>{
    const run=createRun(14);run.phase='campfire';run.hp--;
    expect(remainingRoomActions(run)).toEqual(['rest','upgrade','gold','fuse']);
    const ok=kind==='rest'?rest(run):kind==='upgrade'?upgrade(run,0):kind==='gold'?claimKey(run,'gold'):forgeFuse(run,0,1);
    expect(ok).toBe(true);expect(run.phase).toBe('map');expect(remainingRoomActions(run)).toEqual([]);
  });
  it('only offers upgrades, key and valid pairs when the permanent deck and expedition allow them',()=>{
    const run=createRun(14);run.phase='campfire';run.keys=['gold'];
    run.deck=[{...run.deck[0],temporary:true}];
    expect(remainingRoomActions(run)).toEqual([]);
    run.hp--;expect(remainingRoomActions(run)).toEqual(['rest']);
    run.phase='shop';expect(remainingRoomActions(run)).toEqual([]);
  });
  it('keeps independent legal services, including elevation first unlocked by fusion',()=>{
    const run=createRun(14);run.act=2;run.phase='forge';run.forgeUsed={fusion:false,imprint:false};
    expect(remainingRoomActions(run)).toEqual(['fuse','imprint']);
    expect(forgeFuse(run,1,0)).toBe(true);expect(remainingRoomActions(run)).toEqual(['imprint','mythic']);
    expect(forgeImprint(run,0,'SWIFT')).toBe(true);expect(remainingRoomActions(run)).toEqual(['mythic']);
    expect(forgeElevate(run,0)).toBe(true);expect(remainingRoomActions(run)).toEqual([]);
  });
  it('recovers a spent forge from a save once and leaves an available mythic action playable',()=>{
    const run=createRun(14);run.phase='forge';run.act=2;run.forgeUsed={fusion:true,imprint:true};
    run.deck=[fuseCards(cardCatalog.get('shove')!,cardCatalog.get('pull')!)];
    expect(exitSpentForge(run)).toBe(false);
    expect(forgeElevate(run,0)).toBe(true);
    expect(exitSpentForge(run)).toBe(true);expect(run.phase).toBe('map');
    expect(exitSpentForge(run)).toBe(false);
  });
  it('an unused allowance without eligible cards cannot strand the player in a forge',()=>{
    const run=createRun(14);run.phase='forge';run.forgeUsed={fusion:false,imprint:false};
    const alloy=fuseCards(cardCatalog.get('shove')!,cardCatalog.get('pull')!);
    run.deck=[imprintCard(alloy,'SWIFT')];
    expect(remainingRoomActions(run)).toEqual([]);
    run.act=3;expect(remainingRoomActions(run)).toEqual(['mythic']);
    expect(forgeElevate(run,0)).toBe(true);expect(remainingRoomActions(run)).toEqual(['imprint']);
  });
});
