import { describe, expect, it } from 'vitest';
import { randomChange } from './randomChange';
import { seededRandom } from './seededRandom';

describe('randomChange', () => {
  it('always gives a different order of the same stops', () => {
    const random = seededRandom(5);
    for (const size of [2, 3, 8]) {
      const from = Array.from({ length: size }, (_, i) => i);
      const to = from.slice();
      let unchanged = 0;
      for (let trial = 0; trial < 500; trial++) {
        randomChange(from, to, random);
        expect(to.toSorted((a, b) => a - b)).toEqual(from);
        if (to.every((stop, i) => stop === from[i])) unchanged++;
      }
      // Turning round a run of one can put it back only where it was, which is never chosen.
      expect(unchanged).toBe(0);
    }
  });
});
