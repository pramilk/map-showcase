import { describe, expect, it } from 'vitest';
import { GeoPath } from '../../../shared/path/GeoPath';
import { straightLegs } from '../../../shared/path/PathGeometry';
import { samplePath } from './samplePath';

const a = { lat: 0, lon: 0 };
const b = { lat: 0, lon: 1 };
const c = { lat: 0, lon: 4 };
const sample = (path: GeoPath, count: number) => samplePath(path.points[0], straightLegs(path), count);

describe('samplePath', () => {
  it('spreads samples evenly by distance across legs', () => {
    const samples = sample(new GeoPath([a, b, c]), 9);
    expect(samples).toHaveLength(9);
    expect(samples[2]?.point.lon).toBeCloseTo(1, 3);
    expect(samples.at(-1)?.point.lon).toBeCloseTo(4, 6);
    expect(samples.at(-1)?.metres).toBeCloseTo(new GeoPath([a, c]).totalMetres, -2);
  });

  it('goes the short way over the antimeridian', () => {
    const samples = sample(
      new GeoPath([
        { lat: 0, lon: 179 },
        { lat: 0, lon: -179 },
      ]),
      3,
    );
    expect(Math.abs(samples[1]?.point.lon ?? 0)).toBeCloseTo(180, 3);
  });

  it('handles no points, one point and two points at the same place', () => {
    expect(sample(new GeoPath(), 10)).toEqual([]);
    expect(sample(new GeoPath([a]), 10)).toEqual([{ point: a, metres: 0 }]);
    expect(sample(new GeoPath([a, a]), 10)).toEqual([{ point: a, metres: 0 }]);
  });
});
