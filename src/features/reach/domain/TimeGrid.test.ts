import { describe, expect, it } from 'vitest';
import { outlineArea } from './outlineArea';
import { buildTimeGrid, type Road } from './TimeGrid';

const options = { maxSeconds: 100, cellMetres: 50, latitude: 0, metresPerSecond: 1.4 };
// A kilometre east along the equator, reached at 1 m/s.
const road: Road = [0, 0, 0.009, 0, 0, 1000];

describe('time grid and outline', () => {
  it('covers the road up to the limit and a little ground each side', () => {
    const grid = buildTimeGrid([road], options);
    if (!grid) throw new Error('no grid');
    const { shape, squareMetres } = outlineArea(grid, 100, 50);
    // About 100 m of road and two cells of spread: a few hundredths of a square kilometre.
    expect(squareMetres).toBeGreaterThan(10_000);
    expect(squareMetres).toBeLessThan(80_000);
    expect(shape.coordinates).toHaveLength(1);
    const lons = shape.coordinates[0]?.[0]?.map(([lon]) => lon ?? 0) ?? [];
    expect(Math.max(...lons)).toBeGreaterThan(0.0008);
    expect(Math.max(...lons)).toBeLessThan(0.0025);
  });

  it('keeps a diagonal road in one piece', () => {
    const grid = buildTimeGrid([[0, 0, 0.004, 0.004, 0, 90]], options);
    if (!grid) throw new Error('no grid');
    expect(outlineArea(grid, 100, 50).shape.coordinates).toHaveLength(1);
  });

  it('is null when nothing is reached in time', () => {
    expect(buildTimeGrid([[0, 0, 1, 1, 200, 300]], options)).toBeNull();
  });
});
