import { expect, it } from 'vitest';
import { localCalendarDay } from './journal';

it('uses the local calendar across midnight, including leap day and year rollover', () => {
  expect(localCalendarDay(new Date(2028,1,29,0,0))).toBe('20280229');
  expect(localCalendarDay(new Date(2028,11,31,23,59))).toBe('20281231');
  expect(localCalendarDay(new Date(2029,0,1,0,0))).toBe('20290101');
});
