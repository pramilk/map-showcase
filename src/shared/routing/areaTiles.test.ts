import { describe, expect, it } from 'vitest';
import { areaTiles, MAX_AREA_TILES } from './areaTiles';

describe('areaTiles', () => {
  it('covers the box around the points with a tile to spare', () => {
    expect(areaTiles([{ lat: 47.6, lon: -122.33 }])).toHaveLength(9);
    const two = areaTiles([
      { lat: 47.56, lon: -122.4 },
      { lat: 47.67, lon: -122.28 },
    ]);
    expect(two.length).toBeGreaterThan(9);
    expect(two.length).toBeLessThanOrEqual(MAX_AREA_TILES);
    expect(new Set(two.map(String)).size).toBe(two.length);
  });

  it('asks for nothing ahead over a very large area, or without points', () => {
    expect(
      areaTiles([
        { lat: 40, lon: -80 },
        { lat: 41, lon: -78 },
      ]),
    ).toEqual([]);
    expect(areaTiles([])).toEqual([]);
  });
});
