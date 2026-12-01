import { describe, expect, it } from 'vitest';
import { listEclipses } from './eclipse';
import { LUNAR_ZONES, lunarShapes, SOLAR_ZONES, shadowShapes, solarShapes } from './eclipseShapes';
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

  it('draws the shadow of one moment, with its centre while the shadow touches the Earth', () => {
    const during = shadowShapes('solar', Date.parse('2024-04-08T18:17:00Z'));
    const kinds = during.map((feature) => feature.properties?.['kind']);
    expect(kinds).toContain('shadow');
    const umbra = during.find((feature) => feature.properties?.['kind'] === 'umbra');
    // Greatest eclipse of 8 April 2024 was over Mexico.
    if (umbra?.geometry.type !== 'Point') throw new Error('no centre of the shadow');
    const [lon, lat] = umbra.geometry.coordinates as [number, number];
    expect(lat).toBeGreaterThan(15);
    expect(lat).toBeLessThan(35);
    expect(lon).toBeGreaterThan(-115);
    expect(lon).toBeLessThan(-95);

    // Long before, the shadow has not reached the Earth: there is no centre to mark.
    const before = shadowShapes('solar', Date.parse('2024-04-08T12:00:00Z'));
    expect(before.some((feature) => feature.properties?.['kind'] === 'umbra')).toBe(false);
  });

  it('draws where the moon is up at one moment for a lunar eclipse', () => {
    const lunar = shadowShapes('lunar', Date.parse('2026-03-03T11:33:00Z'));
    expect(lunar.length).toBeGreaterThan(0);
    expect(new Set(lunar.map((feature) => feature.properties?.['kind']))).toEqual(new Set(['shadow']));
  });
});
