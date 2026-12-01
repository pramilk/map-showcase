import { describe, expect, it } from 'vitest';
import { DistanceRoute } from './DistanceRoute';

const a = { lat: 0, lon: 0 };
const b = { lat: 0, lon: 1 };

describe('DistanceRoute', () => {
  it('builds legs and a total without changing the original', () => {
    const empty = new DistanceRoute();
    const route = empty.add(a).add(b).add(a);
    expect(empty.points).toHaveLength(0);
    expect(route.legs).toHaveLength(2);
    expect(route.totalMetres).toBeCloseTo(2 * 111_319.49, 0);
  });

  it('moves a point and remeasures, ignoring a point that is not there', () => {
    const route = new DistanceRoute([a, b]);
    expect(route.moveTo(1, a).totalMetres).toBe(0);
    expect(route.moveTo(5, a)).toBe(route);
  });

  it('removes a point', () => {
    expect(new DistanceRoute([a, b]).removeAt(0).points).toEqual([b]);
  });

  it('caps the number of points', () => {
    const full = new DistanceRoute(Array.from({ length: 60 }, () => a));
    expect(full.points).toHaveLength(DistanceRoute.MAX_POINTS);
    expect(full.add(b)).toBe(full);
  });

  it('falls back to the sphere for antipodal points', () => {
    const route = new DistanceRoute([a, { lat: 0, lon: 180 }]);
    expect(route.totalMetres).toBeGreaterThan(20_000_000);
  });
});
