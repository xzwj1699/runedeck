import { describe,expect,it } from 'vitest';
import { createPuzzleBattle } from '../engine/puzzles/catalog';
import { previewCardPlay } from '../engine/combat/preview';
import { playCard } from '../engine/combat/resolver';
import { previewView } from './previewView';
import { boardView } from './boardView';
import { unitVitals,vitalStripe } from './unitVitals';
import { statusKeys,statusRules,statusMarks,statusText } from './statusRules';

describe('in-cell health, Block and deterministic delta overlays',()=>{
  it('uses the exact net changes from the same casts that resolve shield loss, HP loss and lethal',()=>{
    const state=createPuzzleBattle('p12'),pos={x:3,y:1};
    expect(playCard(state,0,pos)).toBe(true);
    const first=previewView(state,previewCardPlay(state,0,pos)!,'zh').vitals?.find(v=>v.cell===8)!;
    expect(first).toMatchObject({hp:17,afterHp:10,block:30,afterBlock:0,lethal:false});
    expect(playCard(state,0,pos)).toBe(true);
    const foe=state.units.find(u=>u.pos.x===3 && u.pos.y===1)!;
    expect(foe).toMatchObject({hp:first.afterHp,block:first.afterBlock});
    const end=previewView(state,previewCardPlay(state,0,pos)!,'zh').vitals?.find(v=>v.cell===8)!;
    expect(end).toMatchObject({hp:10,afterHp:0,block:0,afterBlock:0,lethal:true});
    expect(playCard(state,0,pos)).toBe(true);
    expect(foe.hp).toBe(end.afterHp);
  });
  it('fills both bars using their own scales, including shields larger than maximum HP',()=>{
    const unit={...createPuzzleBattle('p01').units[0],hp:7,maxHp:20,block:36};
    const markup=unitVitals(unit,'en');
    expect(markup).toContain('data-hp-bar data-current="7" data-max="20" title="HP 7"><i style="width:35%"');
    expect(markup).toContain('data-block-bar data-current="36" data-max="36" title="Block 36"><i style="width:100%"');
    expect(vitalStripe('block',36,9,36)).toContain('left:25%;width:75%');
    expect(vitalStripe('hp',5,15,20)).toContain('class="vital-stripe gain"');
    expect(vitalStripe('hp',5,5,20)).toBe('');
  });
  it('displays just one icon for each active condition with a distinct silhouette and its exact stack count',()=>{
    const state=createPuzzleBattle('p01'),unit=state.units[1];
    unit.status={burn:1,chill:2,poison:3,vulnerable:4};
    const shapes=new Set<string>();
    for(const lang of ['zh','en'] as const){
      const board=boardView(state,lang);
      statusKeys.forEach((key,i)=>{
        const text=statusRules[key].name[lang]+' '+(i+1);
        expect(board).toContain(text);
        expect(statusText(unit,lang)).toContain(text);
        expect(statusMarks(unit,lang)).toContain('data-status="'+key+'" data-stacks="'+(i+1)+'"');
        shapes.add(statusRules[key].shape);
      });
    }
    expect(shapes.size).toBe(4);
    unit.status={chill:0,poison:2};
    expect(statusMarks(unit,'zh')).not.toContain('data-status="chill"');
    expect(statusMarks(unit,'zh')).toContain('data-status="poison"');
  });
});
