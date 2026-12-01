import type { LineString } from 'geojson';
import { describe, expect, it } from 'vitest';
import { DistanceRoute } from '../domain/DistanceRoute';
import { routeOverlay } from './routeOverlay';

describe('routeOverlay', () => {
  it('has one line per leg and one point per stop', () => {
    const overlay = routeOverlay(
      new DistanceRoute([
        { lat: 0, lon: 0 },
        { lat: 1, lon: 1 },
      ]),
    );
    expect(overlay.data.features.map((feature) => feature.geometry.type)).toEqual(['LineString', 'Point', 'Point']);
  });

  it('keeps a leg over the antimeridian continuous', () => {
    const overlay = routeOverlay(
      new DistanceRoute([
        { lat: 0, lon: 170 },
        { lat: 0, lon: -170 },
      ]),
    );
    const [line] = overlay.data.features;
    if (!line) throw new Error('no line drawn');
    const lons = (line.geometry as LineString).coordinates.map(([lon]) => lon ?? 0);
    expect(Math.max(...lons)).toBeCloseTo(190, 6);
    expect(Math.min(...lons)).toBeCloseTo(170, 6);
  });
});
