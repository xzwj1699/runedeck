import { describe, expect, it } from 'vitest';
import { applyCombatInput } from '../combat/input';
import { previewCardPlay } from '../combat/preview';
import { previewFreeStep } from '../combat/freeStep';
import { cloneCombat } from '../combat/state';
import { inBounds } from '../board';
import { createPuzzleBattle, puzzles } from './catalog';
import { solvePuzzle } from './solver';

const minimum=[1,2,2,2,2,2,2,2,3,3,3,3,3,4,4,4,5,5,5,6];
const landmark:Record<string,string>={
  p03:'backstab',p05:'MELT',p07:'detonate-construct',p10:'SHATTER',p11:'strike',p12:'SUPERCONDUCT',
  p13:'rewind',p14:'detonate-construct',p16:'blink-blade',p17:'detonate-construct',
  p18:'DETONATE',p19:'overclock',p20:'blink-blade',
};

describe('master puzzle positions and searched first-turn solutions',()=>{
  it('publishes twenty distinct positions, bilingual clues and all four professions',()=>{
    expect(puzzles.map(p=>p.id)).toEqual(minimum.map((_,i)=>'p'+String(i+1).padStart(2,'0')));
    expect(new Set(puzzles.map(p=>p.hero)).size).toBe(4);
    expect(new Set(puzzles.map(p=>p.name.zh)).size).toBe(20);
    expect(new Set(puzzles.map(p=>p.hint.en)).size).toBe(20);
    for(const puzzle of puzzles) {
      expect(puzzle.name.zh).toMatch(/[\u3400-\u9fff]/);
      expect(puzzle.hint.zh).toMatch(/[\u3400-\u9fff]/);
      expect(puzzle.name.en).toMatch(/[a-z]/i);
      const battle=createPuzzleBattle(puzzle.id);
      expect(battle.turn).toBe(1);
      expect(battle.outcome).toBe('active');
      expect(battle.units.every(u=>inBounds(u.pos) && u.hp>0)).toBe(true);
      expect(new Set(battle.units.map(u=>u.pos.x+5*u.pos.y)).size).toBe(battle.units.length);
      expect(battle.hand.every(c=>c.hero===puzzle.hero || c.hero==='neutral')).toBe(true);
    }
    expect(solvePuzzle('p99')).toBeUndefined();
    expect(()=>createPuzzleBattle('p99')).toThrow(RangeError);
  });

  it.each(puzzles)('$id $name.en has a shortest line of legal, preview-exact player actions',puzzle=>{
    const battle=createPuzzleBattle(puzzle.id),fresh=cloneCombat(battle);
    const solution=solvePuzzle(puzzle.id)!;
    expect(solution).toHaveLength(minimum[Number(puzzle.id.slice(1))-1]);
    for(const input of solution) {
      expect(battle.outcome).toBe('active');
      const start=battle.log.length;
      const preview=input.kind==='play'?previewCardPlay(battle,input.index,input.pos):
        input.kind==='step'?previewFreeStep(battle,input.pos):undefined;
      if(input.kind!=='end') expect(preview).toBeDefined();
      expect(applyCombatInput(battle,input)).toBe(true);
      if(preview) expect(battle.log.slice(start)).toEqual(preview.events);
      expect(battle.turn).toBe(1);
    }
    expect(battle.outcome).toBe('victory');
    expect(battle.units.filter(u=>u.kind==='enemy').every(u=>u.hp===0)).toBe(true);
    const signal=landmark[puzzle.id];
    if(signal) expect(battle.log.some(e=>e.kind===signal || e.detail===signal)).toBe(true);

    // Reconstruct the same published setup and replay the independent witness without the solver.
    const replay=createPuzzleBattle(puzzle.id);
    expect(replay).toEqual(fresh);
    for(const input of solution) expect(applyCombatInput(replay,input)).toBe(true);
    expect(replay).toEqual(battle);
  });

  it('keeps separate attempts isolated from mutable cards, marks and puzzle board fixtures',()=>{
    const a=createPuzzleBattle('p20'),b=createPuzzleBattle('p20');
    a.hand[0].effects[0].amount=99;a.afterimages![0].x=4;a.units[1].block=0;
    expect(b.hand[0].effects[0].amount).not.toBe(99);
    expect(b.afterimages![0].x).toBe(1);
    expect(b.units[1].block).toBe(35);
    expect(createPuzzleBattle('p20')).toEqual(b);
  });
});
