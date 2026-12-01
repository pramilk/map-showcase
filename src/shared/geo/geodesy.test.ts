import { describe, expect, it } from 'vitest';
import {
  interpolateGreatCircle,
  sphericalBearing,
  sphericalDistance,
  vincentyDirect,
  vincentyInverse,
} from './geodesy';

const origin = { lat: 0, lon: 0 };
const east = { lat: 0, lon: 1 };

describe('geodesy', () => {
  it('measures one degree of the equator on the ellipsoid', () => {
    const result = vincentyInverse(origin, east);
    expect(result?.distance).toBeCloseTo(111_319.49, 1);
    expect(result?.initialBearing).toBeCloseTo(90, 6);
  });

  it('returns zero for the same point and null for antipodes', () => {
    expect(vincentyInverse(origin, origin)?.distance).toBe(0);
    expect(vincentyInverse(origin, { lat: 0, lon: 180 })).toBeNull();
  });

  it('measures on a sphere', () => {
    expect(sphericalDistance(origin, east)).toBeCloseTo(111_195, 0);
    expect(sphericalBearing(origin, { lat: 1, lon: 0 })).toBe(0);
  });

  it('interpolates with exact end points', () => {
    const points = interpolateGreatCircle(origin, east, 4);
    expect(points).toHaveLength(5);
    expect(points[0]).toBe(origin);
    expect(points[4]).toBe(east);
    expect(points[2]?.lon).toBeCloseTo(0.5, 9);
  });

  it('handles antipodal and identical points', () => {
    expect(interpolateGreatCircle(origin, { lat: 0, lon: 180 }, 4)).toHaveLength(5);
    expect(interpolateGreatCircle(origin, origin, 4)).toHaveLength(2);
  });
});

describe('vincentyDirect', () => {
  it('lands where the inverse measures back to, also across the date line', () => {
    const start = { lat: 21.3, lon: 179.5 };
    const end = vincentyDirect(start, 75, 1_500_000);
    expect(end.lon).toBeLessThan(0);
    const back = vincentyInverse(start, end);
    expect(back?.distance).toBeCloseTo(1_500_000, 2);
  });
});
