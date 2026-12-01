import { describe, expect, it } from 'vitest';
import { profileStats } from './profileStats';

describe('profileStats', () => {
  it('adds up climbing and descending and ignores jitter', () => {
    expect(profileStats([10, 11, 9, 30, 29, 5])).toEqual({ min: 5, max: 30, gain: 20, loss: 25 });
  });

  it('counts a slow steady climb', () => {
    expect(profileStats([0, 2, 4, 6, 8])?.gain).toBe(8);
  });

  it('has nothing to say about an empty profile', () => {
    expect(profileStats([])).toBeNull();
  });
});
