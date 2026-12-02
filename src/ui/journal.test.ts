import { afterEach,expect,it,vi } from 'vitest';
import {createRun} from '../engine/run/runState';
import {readProfile} from '../engine/meta/profile';
import { createJournal,localCalendarDay } from './journal';

it('uses the local calendar across midnight, including leap day and year rollover', () => {
  expect(localCalendarDay(new Date(2028,1,29,0,0))).toBe('20280229');
  expect(localCalendarDay(new Date(2028,11,31,23,59))).toBe('20281231');
  expect(localCalendarDay(new Date(2029,0,1,0,0))).toBe('20290101');
});


afterEach(()=>vi.unstubAllGlobals());

it('retries an interrupted journal write and keeps a successful archive on later visits',()=>{
  let stored='';
  const setItem=vi.fn((_key:string,next:string)=>{stored=next;});
  vi.stubGlobal('localStorage',{getItem:()=>stored,setItem});
  const journal=createJournal(),finished=createRun(9);
  finished.phase='victory';finished.act=3;
  // Use the journal's normal discovery path; toast rendering is unrelated to the write.
  const toast={className:'',setAttribute:vi.fn(),append:vi.fn(),isConnected:true};
  vi.stubGlobal('document',{querySelector:()=>toast,createElement:()=>({})});
  vi.stubGlobal('window',{setTimeout:vi.fn()});
  journal.observe(finished,'zh');
  setItem.mockImplementationOnce(()=>{throw new Error('Full');});
  expect(()=>journal.save()).toThrow('Full');
  expect(stored).toBe('');
  journal.save();journal.observe(finished,'zh');journal.save();
  expect(setItem).toHaveBeenCalledTimes(2);
  expect(readProfile(stored).history).toHaveLength(1);
  expect(readProfile(stored).ascension.vanguard).toBe(1);
});
