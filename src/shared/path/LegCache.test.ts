import { describe, expect, it } from 'vitest';
import { LegCache } from './LegCache';

const a = { lat: 0, lon: 0 };
const b = { lat: 0, lon: 1 };
const leg = { line: [a, b], metres: 1, seconds: 1 };

describe('LegCache', () => {
  it('remembers a leg per direction and way of travelling', () => {
    const cache = new LegCache();
    cache.set('walk', a, b, leg);
    expect(cache.get('walk', a, b)).toBe(leg);
    expect(cache.get('walk', b, a)).toBeUndefined();
    expect(cache.get('bike', a, b)).toBeUndefined();
  });

  it('forgets the oldest when full', () => {
    const cache = new LegCache();
    for (let i = 0; i <= 200; i++) cache.set('walk', { lat: i, lon: 0 }, b, leg);
    expect(cache.get('walk', { lat: 0, lon: 0 }, b)).toBeUndefined();
    expect(cache.get('walk', { lat: 200, lon: 0 }, b)).toBe(leg);
  });
});
