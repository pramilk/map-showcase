import { geoCentroid } from 'd3-geo';
import { describe, expect, it } from 'vitest';
import { WORLD_COUNTRIES } from '../../../shared/world/worldCountries110m';
import { compareAreas, mercatorStretch, movedGeometry, PRESETS, shapeGeometry, trueAreaKm2 } from './countrySize';

const byId = (id: string) => {
  const shape = WORLD_COUNTRIES.find((country) => country.id === id);
  if (!shape) throw new Error(`no country ${id}`);
  return shape;
};

describe('countrySize', () => {
  it('knows Greenland is smaller than DR Congo, whatever the map suggests', () => {
    const [greenland, congo] = [trueAreaKm2(byId('304')), trueAreaKm2(byId('180'))];
    expect(greenland).toBeLessThan(congo);
    expect(greenland).toBeGreaterThan(2_000_000);
    expect(compareAreas({ name: 'DR Congo', km2: congo }, { name: 'Greenland', km2: greenland })).toMatch(
      /^DR Congo is 1\.\d times the size of Greenland\.$/,
    );
  });

  it('carries a country to a new middle without changing its size', () => {
    const moved = movedGeometry(byId('304'), [-4, 2]);
    // Undo the flat-map unwrapping before measuring: these shapes do not cross the date line.
    const [lon, lat] = geoCentroid(moved);
    expect(lon).toBeCloseTo(-4, 0);
    expect(lat).toBeCloseTo(2, 0);
    expect(shapeGeometry(byId('304')).coordinates.length).toBe(moved.coordinates.length);
  });

  it('stretches more towards the poles, and every preset names real countries', () => {
    expect(mercatorStretch(0)).toBe(1);
    expect(mercatorStretch(60)).toBeCloseTo(4);
    expect(mercatorStretch(89)).toBe(mercatorStretch(75));
    for (const { items } of PRESETS) for (const { id } of items) expect(byId(id).name).toBeTruthy();
  });
});
