import { describe, expect, it } from 'vitest';
import { GeoPath } from './GeoPath';
import { routedLegs, straightLegs, totalMetres, totalSeconds } from './PathGeometry';

const path = new GeoPath([
  { lat: 0, lon: 0 },
  { lat: 0, lon: 1 },
]);

describe('path geometry', () => {
  it('draws straight legs with no travel time', () => {
    const legs = straightLegs(path);
    expect(legs[0]?.line).toHaveLength(65);
    expect(totalMetres(legs)).toBeCloseTo(path.totalMetres);
    expect(totalSeconds(legs)).toBeNull();
    expect(totalSeconds([])).toBeNull();
  });

  it('adds up routed legs', () => {
    const legs = routedLegs([
      { line: [], metres: 10, seconds: 4 },
      { line: [], metres: 5, seconds: 1 },
    ]);
    expect([totalMetres(legs), totalSeconds(legs)]).toEqual([15, 5]);
  });
});
