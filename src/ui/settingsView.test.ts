import { describe,expect,it } from 'vitest';
import { settingsView } from './settingsView';

describe('sound and motion preferences',()=>{
  const settings={musicVolume:.23,sfxVolume:.76,musicMuted:true,sfxMuted:false,reduceMotion:true};
  it('renders independent native keyboard controls and their actual persisted values',()=>{
    const ui=settingsView(settings,'zh');
    expect(ui).toContain('value="23" data-volume="music"');
    expect(ui).toContain('value="76" data-volume="sfx"');
    expect(ui).toContain('data-mute="music" type="checkbox" checked');
    expect(ui).not.toContain('data-mute="sfx" type="checkbox" checked');
    expect(ui).toContain('data-reduce-motion checked');
  });
  it('localizes accessible range labels, values and the system motion preference explanation',()=>{
    const ui=settingsView({...settings,musicVolume:0,sfxVolume:1,reduceMotion:false},'en');
    expect(ui).toContain('aria-label="Ambient music · volume"');
    expect(ui).toContain('aria-label="Combat sounds · volume"');
    expect(ui).toContain('0%</output>');
    expect(ui).toContain('100%</output>');
    expect(ui).toContain('system requests reduced motion');
  });
});
