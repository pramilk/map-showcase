import { describe, expect, it } from 'vitest';
import { sphericalDistance } from '../geo/geodesy';
import { COORD_SCALE } from './graphFormat';
import { remainingSeconds } from './remainingSeconds';

describe('remainingSeconds', () => {
  it('is zero at the goal and never more than the straight-line time', () => {
    const goal = { lat: 47.6, lon: -122.3 };
    const estimate = remainingSeconds(goal, 10);
    expect(estimate(goal.lon * COORD_SCALE, goal.lat * COORD_SCALE)).toBeCloseTo(0, 6);
    for (const from of [
      { lat: 47.7, lon: -122.3 },
      { lat: 47.6, lon: -122.5 },
      { lat: 46.8, lon: -121.2 },
    ]) {
      const seconds = estimate(from.lon * COORD_SCALE, from.lat * COORD_SCALE);
      expect(seconds).toBeLessThanOrEqual(sphericalDistance(from, goal) / 10);
      expect(seconds).toBeGreaterThan((sphericalDistance(from, goal) / 10) * 0.97);
    }
  });
});
