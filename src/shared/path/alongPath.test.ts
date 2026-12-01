import { describe, expect, it } from 'vitest';
import { nearestOnPath, positionAt } from './alongPath';
import type { DrawnLeg } from './PathGeometry';

const at = (lon: number) => ({ lat: 0, lon });
const legs: DrawnLeg[] = [
  { line: [at(0), at(1)], metres: 1000, seconds: 100 },
  { line: [at(1), at(2), at(3)], metres: 2000, seconds: 400 },
];

describe('positions along a path', () => {
  it('finds the closest place and how far along it is', () => {
    const position = nearestOnPath(legs, { lat: 0.2, lon: 1.5 });
    expect(position?.point.lon).toBeCloseTo(1.5, 6);
    expect(position?.metres).toBeCloseTo(1500, 6);
    expect(position?.seconds).toBeCloseTo(200, 6);
    expect(position?.leg).toBe(1);
  });

  it('finds the place at a distance, clamped to the path', () => {
    expect(positionAt(legs, 500)).toMatchObject({ leg: 0, metres: 500, seconds: 50 });
    expect(positionAt(legs, 99_999)?.point.lon).toBeCloseTo(3, 6);
    expect(positionAt(legs, -5)?.metres).toBe(0);
  });

  it('has no time on straight lines and nothing on an empty path', () => {
    expect(positionAt([{ line: [at(0), at(1)], metres: 10, seconds: null }], 5)?.seconds).toBeNull();
    expect(nearestOnPath([], at(0))).toBeNull();
  });
});
