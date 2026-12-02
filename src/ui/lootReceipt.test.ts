import { describe,expect,it } from 'vitest';
import { cardCatalog } from '../engine/cards/catalog';
import { charmCatalog } from '../engine/charms/catalog';
import { relicCatalog } from '../engine/relics/catalog';
import { createRun } from '../engine/run/runState';
import { defaultChoice } from './forgeView';
import { roomAction } from './roomActions';
import { roomClosureView } from './roomClosure';
import { roomView } from './shopEventView';

function meeting(id:string){
  const run=createRun(25);run.phase='event';run.eventId=id;
  return run;
}
const act=(run:ReturnType<typeof createRun>,dataset:DOMStringMap)=>roomAction(run,dataset,defaultChoice(),null,()=>-1);

describe('actual room receipts',()=>{
  it('records capped healing and max HP separately instead of quoting a promised heal',()=>{
    const run=meeting('moon');run.hp=60;
    const receipt=act(run,{event:'0'})!.receipt!;
    expect(receipt.detail.zh).toContain('生命上限 64 → 62 (-2)');
    expect(receipt.detail.en).toContain('HP 60 → 62 (+2)');
    run.hp=1;
    expect(roomClosureView(receipt,run,'zh')).toContain('生命 60 → 62 (+2)');
  });
  it('rejects a lethal event payment and gives the walk-on choice a truthful result',()=>{
    const run=meeting('bell');run.hp=6;const old=JSON.stringify(run);
    expect(act(run,{event:'0'})).toEqual({changed:false});expect(JSON.stringify(run)).toBe(old);
    expect(act(run,{event:'1'})!.receipt!.detail.en).toBe('Kept your resources.');
  });
  it('identifies the rolled relic and exact curse, including when the recipient already has a copy',()=>{
    const run=meeting('crypt');run.deck.push(cardCatalog.get('frailty')!);
    const receipt=act(run,{event:'0'})!.receipt!,relic=relicCatalog.get(run.relics.at(-1)!)!;
    expect(receipt.detail.zh).toContain(relic.name.zh);expect(receipt.detail.en).toContain(relic.name.en);
    expect(receipt.detail.zh).toContain('获得诅咒 '+run.deck.at(-1)!.name.zh);
    run.phase='event';run.eventId='moth';
    expect(act(run,{event:'0'})!.receipt!.detail.en).toContain('Curse removed · '+cardCatalog.get('frailty')!.name.en);
  });
  it('describes the actual randomly imprinted card, its sigil and the price',()=>{
    const run=meeting('mirrors'),receipt=act(run,{event:'0'})!.receipt!;
    expect(receipt.detail.en).toContain('Gold -20');
    expect(receipt.detail.en).toContain(run.deck.find(c=>c.sigils.includes('ECHO'))!.name.en+' · Echo');
    expect(receipt.detail.zh).not.toContain('移除');
  });
  it('reports the two consumed materials and the fused event card',()=>{
    const run=meeting('loom'),receipt=act(run,{event:'0'})!.receipt!;
    const fused=run.deck.find(c=>c.fusedFrom)!;
    expect(receipt.detail.zh).toContain('生命 64 → 61 (-3)');
    expect(receipt.detail.zh).toContain(fused.name.zh);
    for(const id of fused.fusedFrom!)expect(receipt.detail.zh).toContain(cardCatalog.get(id)!.name.zh);
  });
  it('reports a stowed event stone or, on a full belt, rejects without a receipt',()=>{
    const run=meeting('moth');run.belt=['spike-stone','melt-stone','echo-stone'];
    expect(act(run,{event:'2'})).toEqual({changed:false});
    run.belt.pop();
    expect(act(run,{event:'2'})!.receipt!.detail.en).toContain(charmCatalog.get('fire-flask')!.name.en);
  });
  it('shows zero healing as a disabled bilingual camp choice and preserves other services',()=>{
    const run=createRun(1);run.phase='campfire';
    expect(roomView(run,'zh',defaultChoice())).toContain('data-rest disabled>休息（生命已满）');
    expect(roomView(run,'en',defaultChoice())).toContain('Rest (HP full)');
    expect(act(run,{rest:''})).toEqual({changed:false});
    expect(roomView(run,'zh',defaultChoice())).toContain('data-upgrade');
    run.hp--;expect(roomView(run,'zh',defaultChoice())).toContain('data-rest>休息 · +1 HP');
  });
});
