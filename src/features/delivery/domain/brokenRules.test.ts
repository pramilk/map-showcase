import { describe, expect, it } from 'vitest';
import { brokenRules } from './brokenRules';

describe('brokenRules', () => {
  const stops = [{ place: 'first' as const }, {}, { place: 'last' as const }, { after: 1 }];

  it('accepts an order that keeps every rule', () => {
    expect(brokenRules(stops, [0, 1, 3, 2])).toEqual([]);
  });

  it('names each rule an order breaks', () => {
    expect(brokenRules(stops, [2, 3, 0, 1])).toEqual([
      { stop: 0, rule: 'first' },
      { stop: 2, rule: 'last' },
      { stop: 3, rule: 'after' },
    ]);
  });

  it('checks visit numbers, which do not count against first or last', () => {
    const numbered = [{ place: 1 }, { place: 'first' as const }, { place: 9 }];
    expect(brokenRules(numbered, [0, 1, 2])).toEqual([]);
    expect(brokenRules(numbered, [1, 0, 2])).toEqual([{ stop: 0, rule: 'place' }]);
  });
});
