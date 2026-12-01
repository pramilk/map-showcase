import { describe, expect, it, vi } from 'vitest';
import { RoutePlanner } from './RoutePlanner';
import { TravelMatrixBuilder } from './TravelMatrixBuilder';
import { FixtureTiles } from './testing/FixtureTiles';
import { ROAD_POINTS, STRAIGHT_ROAD } from './testing/straightRoad';

// The usual box is made so small that it holds only the first node, as if the way round were far outside it; only
// the wide box asked for after nothing was found holds the road.
vi.mock('./SearchBounds', async (original) => {
  const real = await original<typeof import('./SearchBounds')>();
  // Loaded here, as this runs before the imports above are ready.
  const { COORD_SCALE } = await import('./graphFormat');
  const { ROAD_POINTS } = await import('./testing/straightRoad');
  const [point] = ROAD_POINTS;
  const tiny = {
    minLon: (point.lon - 0.0001) * COORD_SCALE,
    maxLon: (point.lon + 0.0001) * COORD_SCALE,
    minLat: (point.lat - 0.0001) * COORD_SCALE,
    maxLat: (point.lat + 0.0001) * COORD_SCALE,
  };
  return {
    ...real,
    boundsAround: (points: never, margin?: number) => (margin === undefined ? tiny : real.boundsAround(points, margin)),
  };
});

describe('a way round that leaves the usual search box', () => {
  it('is found for the travel times, by looking again wider', async () => {
    const { travel } = await new TravelMatrixBuilder(new FixtureTiles([STRAIGHT_ROAD])).build(ROAD_POINTS, {
      maxSeconds: 3600,
    });
    expect(travel[0]?.[2]?.seconds).toBe(20);
    expect(travel[2]?.[0]?.seconds).toBe(20);
  });

  it('is found for the route to draw too', async () => {
    const leg = await new RoutePlanner(new FixtureTiles([STRAIGHT_ROAD])).leg(ROAD_POINTS[0], ROAD_POINTS[2], 'drive');
    expect(leg.seconds).toBe(20);
  });

  it('is not searched for beyond a box the caller set', async () => {
    const box = { minLon: 0, maxLon: 1, minLat: 0, maxLat: 1 };
    const { travel } = await new TravelMatrixBuilder(new FixtureTiles([STRAIGHT_ROAD])).build(ROAD_POINTS, {
      maxSeconds: 3600,
      bounds: box,
    });
    expect(travel[0]?.[2]).toBeNull();
  });
});
