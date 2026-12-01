import { describe, expect, it } from 'vitest';
import { GeoPath } from '../../../shared/path/GeoPath';
import { samplePath } from './samplePath';

const a = { lat: 0, lon: 0 };
const b = { lat: 0, lon: 1 };
const c = { lat: 0, lon: 4 };

describe('samplePath', () => {
  it('spreads samples along the legs in proportion to their length', () => {
    const samples = samplePath(new GeoPath([a, b, c]), 9);
    expect(samples).toHaveLength(9);
    expect(samples[2]?.point).toEqual(b);
    expect(samples.at(-1)?.point).toEqual(c);
    expect(samples.at(-1)?.metres).toBeCloseTo(new GeoPath([a, c]).totalMetres, -2);
  });

  it('handles no points, one point and two points at the same place', () => {
    expect(samplePath(new GeoPath(), 10)).toEqual([]);
    expect(samplePath(new GeoPath([a]), 10)).toEqual([{ point: a, metres: 0 }]);
    expect(samplePath(new GeoPath([a, a]), 10).at(-1)?.metres).toBe(0);
  });
});
