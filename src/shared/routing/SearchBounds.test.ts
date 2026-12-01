import { describe, expect, it } from 'vitest';
import { COORD_SCALE } from './graphFormat';
import { boundsAround } from './SearchBounds';

const degrees = (value: number) => value / COORD_SCALE;

describe('boundsAround', () => {
  it('keeps a minimum margin around close points', () => {
    const bounds = boundsAround([{ lat: 0, lon: 0 }]);
    expect(degrees(bounds.maxLat)).toBeCloseTo(8000 / 111_320, 5);
    expect(degrees(bounds.minLon)).toBeCloseTo(-8000 / 111_320, 5);
  });

  it('widens the margin with the spread of the points', () => {
    const bounds = boundsAround([
      { lat: 0, lon: 0 },
      { lat: 0, lon: 1 },
    ]);
    expect(degrees(bounds.maxLon)).toBeCloseTo(1.25, 5);
  });
});
