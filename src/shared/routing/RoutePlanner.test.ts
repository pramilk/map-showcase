import { describe, expect, it } from 'vitest';
import { ACCESS_CAR, ACCESS_WALK } from './graphFormat';
import { RoutePlanner } from './RoutePlanner';
import { FixtureTiles } from './testing/FixtureTiles';
import { ROAD_POINTS, STRAIGHT_ROAD } from './testing/straightRoad';

const [a, b, c] = ROAD_POINTS;
const everyone = {
  ...STRAIGHT_ROAD,
  edges: STRAIGHT_ROAD.edges.map((edge) => ({ ...edge, access: ACCESS_CAR | ACCESS_WALK, walkHill: 64 })),
};
const planner = new RoutePlanner(new FixtureTiles([everyone]));

describe('RoutePlanner', () => {
  it('traces the road between two points and times it for the mode', async () => {
    const drive = await planner.leg(a, c, 'drive');
    expect(drive.line).toEqual([a, a, b, c, c].map((p) => ({ lat: p.lat, lon: expect.closeTo(p.lon, 6) })));
    expect(drive.metres).toBe(200);
    const walk = await planner.leg(a, c, 'walk');
    expect(walk.seconds).toBeGreaterThan(drive.seconds);
  });

  it('refuses points too far apart or away from roads', async () => {
    await expect(planner.leg(a, { lat: 48.6, lon: a.lon }, 'walk')).rejects.toThrow('limited to 40 km');
    await expect(planner.leg(a, { lat: 47.65, lon: a.lon }, 'walk')).rejects.toThrow('too far from any road');
  });

  it('says when there is no way through', async () => {
    const oneWay = new RoutePlanner(
      new FixtureTiles([
        {
          ...STRAIGHT_ROAD,
          edges: [
            { from: 0, to: 1, len: 100, access: ACCESS_CAR },
            { from: 2, to: 1, len: 100, access: ACCESS_CAR },
          ],
        },
      ]),
    );
    await expect(oneWay.leg(a, c, 'drive')).rejects.toThrow('no way between');
  });

  it('stops when cancelled', async () => {
    await expect(planner.leg(a, c, 'drive', AbortSignal.abort())).rejects.toThrow('abort');
  });
});
