import { describe, expect, it } from 'vitest';
import { listEclipses } from './eclipse';
import { LUNAR_ZONES, lunarShapes, SOLAR_ZONES, solarShapes } from './eclipseShapes';
import { listLunarEclipses } from './lunarEclipse';

describe('eclipseShapes', () => {
  it('gives the zones, the central band and the greatest point of a total eclipse', () => {
    const total = listEclipses(2024, 2024).find((eclipse) => eclipse.id === '2024-04-08');
    if (!total) throw new Error('no eclipse');
    const kinds = solarShapes(total).map((feature) => feature.properties?.['kind']);
    expect(kinds).toEqual([...SOLAR_ZONES.map(() => 'zone'), 'band', 'centre', 'greatest']);
  });

  it('gives where the moon is up for a lunar eclipse', () => {
    const [eclipse] = listLunarEclipses(2025, 2025);
    if (!eclipse) throw new Error('no eclipse');
    const shapes = lunarShapes(eclipse);
    expect(shapes).toHaveLength(LUNAR_ZONES.length);
  });
});
