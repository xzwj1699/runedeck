import { describe, expect, it } from 'vitest';
import { PRNG } from '../prng';

describe('PRNG', () => {
  it('produces identical sequences for identical seeds and clones', () => {
    const a = new PRNG(2026);
    const b = new PRNG(2026);
    for (let i = 0; i < 100; i++) expect(a.nextU32()).toBe(b.nextU32());
    const c = a.clone();
    for (let i = 0; i < 50; i++) expect(a.nextU32()).toBe(c.nextU32());
  });

  it('shuffles arrays deterministically without losing elements', () => {
    const a = new PRNG(99).shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
    const b = new PRNG(99).shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(a).toEqual(b);
    expect([...a].sort((x, y) => x - y)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
