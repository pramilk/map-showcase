import { describe, expect, it } from 'vitest';
import { corridorTiles } from './corridorTiles';

describe('corridorTiles', () => {
  it('lists each tile along the line once', () => {
    const tiles = corridorTiles({ lat: 47.6, lon: -122.33 }, { lat: 47.6, lon: -122.0 });
    expect(tiles.length).toBeGreaterThan(2);
    expect(new Set(tiles.map(String)).size).toBe(tiles.length);
    expect(new Set(tiles.map(([, y]) => y)).size).toBe(1);
  });

  it('is one tile for a point, and bounded for a very long line', () => {
    const point = { lat: 47.6, lon: -122.33 };
    expect(corridorTiles(point, point)).toHaveLength(1);
    expect(corridorTiles(point, { lat: 30, lon: -90 }).length).toBeLessThanOrEqual(25);
  });
});
