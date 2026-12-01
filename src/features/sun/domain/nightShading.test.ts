import type { MultiPolygon, Position } from 'geojson';
import { describe, expect, it } from 'vitest';
import { subsolarPoint, sunAngle } from '../../../shared/astro/solar';
import { antipodeOf } from '../../../shared/geo/antipodeOf';
import { NIGHT_DEPTHS, nightShading } from './nightShading';

const MOMENT = Date.UTC(2026, 5, 21, 12);

/** Even-odd containment on the flat map, which is how the shapes are drawn. */
function contains({ coordinates }: MultiPolygon, [x, y]: [number, number]): boolean {
  const crosses = (ring: Position[]) =>
    ring.filter(([x1 = 0, y1 = 0], i) => {
      const [x2 = 0, y2 = 0] = ring[(i + 1) % ring.length] ?? [];
      return y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1);
    }).length;
  return coordinates.some((polygon) => polygon.reduce((total, ring) => total + crosses(ring), 0) % 2 === 1);
}

describe('nightShading', () => {
  it('makes one shape per twilight depth, around the point opposite the sun', () => {
    const shades = nightShading(MOMENT);
    expect(shades.map((shade) => shade.properties?.['depth'])).toEqual(NIGHT_DEPTHS);
    const midnight = antipodeOf(subsolarPoint(MOMENT));
    expect(sunAngle(MOMENT, midnight).elevation).toBeLessThan(-80);
    const first = shades[0]?.geometry as MultiPolygon;
    const points = first.coordinates.flat(2);
    expect(points.every(([lon = 999, lat = 999]) => Math.abs(lon) <= 180 && Math.abs(lat) <= 86)).toBe(true);
    // Midday in London is outside the shading; midnight over New Zealand and the dark south pole are inside.
    expect(contains(first, [0, 51])).toBe(false);
    expect(contains(first, [175, -40])).toBe(true);
    expect(contains(first, [0, -80])).toBe(true);
  });
});
