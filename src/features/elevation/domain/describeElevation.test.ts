import { describe, expect, it } from 'vitest';
import { describeElevation } from './describeElevation';

const profile = [100, 150, 120, 300].map((elevation, i) => ({
  elevation,
  metres: i * 10,
  point: { lat: 0, lon: 0 },
}));

describe('describeElevation', () => {
  it('gives the height and the climbing so far', () => {
    expect(describeElevation(profile, 20, 'km')).toEqual([
      ['Height here', '120 m'],
      ['Climbed', '↑ 50 m'],
      ['Descended', '↓ 30 m'],
    ]);
  });

  it('starts at the first sample and has nothing for no profile', () => {
    expect(describeElevation(profile, -5, 'km')[0]).toEqual(['Height here', '100 m']);
    expect(describeElevation([], 5, 'km')).toEqual([]);
  });
});
