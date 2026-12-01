import { describe, expect, it } from 'vitest';
import { ACCESS_CAR, nodeKey, tileKey } from './graphFormat';
import { OneToManySearch } from './OneToManySearch';
import type { RoadPoint } from './snapToRoad';
import { FixtureTiles } from './testing/FixtureTiles';
import { ROAD_X, ROAD_Y, STRAIGHT_ROAD } from './testing/straightRoad';
import { tracePath } from './tracePath';

const road = (from: number, to: number) => ({ from, to, len: 100, access: ACCESS_CAR });
const at = (index: number): RoadPoint => ({
  node: nodeKey(tileKey(ROAD_X, ROAD_Y), index),
  offsetM: 0,
  lat: 47.6,
  lon: -122.33,
});

// 0 -> 1 -> 2, and a longer way 0 -> 3 -> 1. Turning from 0 -> 1 onto 1 -> 2 is banned.
const NO_DIRECT_TURN = {
  ...STRAIGHT_ROAD,
  nodes: [...STRAIGHT_ROAD.nodes, { lat: 47.601, lon: -122.3295 }],
  edges: [road(0, 1), road(0, 3), road(1, 2), road(3, 1)],
  turns: [{ outEdge: 2, inEdge: 0, modes: ACCESS_CAR }],
};

describe('OneToManySearch with a banned turn', () => {
  const tiles = new FixtureTiles([NO_DIRECT_TURN]);
  const search = new OneToManySearch(tiles);

  // The fastest way into node 1 may not turn onward, so the slower way in must not be thrown away.
  it('takes a slower way into a junction when only that one may continue', async () => {
    const outcome = await search.run(at(0), [at(2), at(1)], { maxSeconds: 3600, paths: true });
    expect(outcome.travel).toEqual([
      { seconds: 30, metres: 300 },
      { seconds: 10, metres: 100 },
    ]);
    if (!outcome.arrivals) throw new Error('no paths kept');
    const around = await tracePath(outcome.arrivals, at(2).node, tiles);
    expect(around.map((point) => point.lat)).toEqual([47.6, 47.601, 47.6, 47.6]);
    expect(await tracePath(outcome.arrivals, at(1).node, tiles)).toHaveLength(2);
  });

  it('follows every road within the limit when asked for them, without targets', async () => {
    const roads: [number, number][] = [];
    const everywhere = new OneToManySearch(new FixtureTiles([STRAIGHT_ROAD]));
    await everywhere.run(at(0), [], { maxSeconds: 15, onEdge: (...edge) => roads.push([edge[4], edge[5]]) });
    // Out to node 1, back, and on toward node 2, which is past the limit.
    expect(roads).toEqual([
      [0, 10],
      [10, 20],
      [10, 20],
    ]);
  });

  it('finds no way where the banned turn is the only one', async () => {
    const only = new OneToManySearch(
      new FixtureTiles([
        { ...NO_DIRECT_TURN, edges: [road(0, 1), road(1, 2)], turns: [{ outEdge: 1, inEdge: 0, modes: ACCESS_CAR }] },
      ]),
    );
    expect((await only.run(at(0), [at(2)], { maxSeconds: 3600 })).travel).toEqual([null]);
  });
});
