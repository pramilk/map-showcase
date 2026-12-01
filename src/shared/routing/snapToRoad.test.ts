import { describe, expect, it } from 'vitest';
import { nodeKey, tileKey } from './graphFormat';
import { snapToRoad } from './snapToRoad';
import { FixtureTiles } from './testing/FixtureTiles';
import { ROAD_POINTS, ROAD_X, ROAD_Y, STRAIGHT_ROAD } from './testing/straightRoad';

const tiles = new FixtureTiles([STRAIGHT_ROAD]);

describe('snapToRoad', () => {
  it('finds the nearest drivable node', async () => {
    const road = await snapToRoad({ lat: 47.6001, lon: ROAD_POINTS[1].lon }, tiles);
    expect(road?.node).toBe(nodeKey(tileKey(ROAD_X, ROAD_Y), 1));
    expect(road?.offsetM).toBeCloseTo(11.1, 0);
  });

  it('gives up when no road is close enough', async () => {
    expect(await snapToRoad({ lat: 47.61, lon: -122.33 }, tiles)).toBeNull();
  });

  it('ignores nodes a car cannot leave from', async () => {
    const closed = new FixtureTiles([
      { ...STRAIGHT_ROAD, edges: STRAIGHT_ROAD.edges.map((edge) => ({ ...edge, access: 1 })) },
    ]);
    expect(await snapToRoad(ROAD_POINTS[0], closed)).toBeNull();
  });
});
