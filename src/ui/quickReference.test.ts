import { describe,expect,it } from 'vitest';
import { createCombat } from '../engine/combat/state';
import { battleView } from './battleView';
import { settingsView } from './settingsView';

const prefs={musicVolume:.5,sfxVolume:.5,musicMuted:false,sfxMuted:false,reduceMotion:false};

describe('the keyboard reference',()=>{
  it.each(['zh','en'] as const)('includes every game key and the two arrow contexts in %s',lang=>{
    const view=settingsView(prefs,lang);
    const keys=[...view.matchAll(/<dt><kbd>([^<]+)<\/kbd><\/dt>/g)].map(m=>m[1]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual(expect.arrayContaining(['1–9','0 / -','WASD / ↑↓←→','Tab / Shift+Tab','Enter / Space','Z','R','E','H / ?','L','Esc']));
    expect(view).toContain(lang==='zh'?'Shift + 方向键可逐格查看':'Shift + arrows to inspect its neighbors');
    expect(view).toContain('tabindex="-1"');
    expect(view).toContain('data-book-lang');
  });
  it.each(['zh','en'] as const)('assigns distinct accessible labels and matching visible keys to undo and rewind in %s',lang=>{
    const view=battleView(createCombat(),1,lang);
    expect(view).toMatch(/data-undo-approach aria-keyshortcuts="Z Backspace"[^<]+<kbd>Z<\/kbd>/);
    expect(view).toMatch(/data-turn-reset aria-keyshortcuts="R"[^<]+<kbd>R<\/kbd>/);
    expect(view).toContain(lang==='zh'?'<kbd>Tab</kbd> 选目标':'<kbd>Tab</kbd> Aim');
  });
});
