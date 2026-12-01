import { describe, expect, it, vi } from 'vitest';
import { ACCESS_CAR } from './graphFormat';
import { TravelMatrixBuilder } from './TravelMatrixBuilder';
import { FixtureTiles } from './testing/FixtureTiles';
import { ROAD_POINTS, STRAIGHT_ROAD } from './testing/straightRoad';

const builder = new TravelMatrixBuilder(new FixtureTiles([STRAIGHT_ROAD]));
const options = { maxSeconds: 3600 };

describe('TravelMatrixBuilder', () => {
  it('times every ordered pair', async () => {
    const onRow = vi.fn();
    const { travel, nodesSettled } = await builder.build(ROAD_POINTS, { ...options, onRow });
    expect(travel[0]?.map((cell) => cell?.seconds)).toEqual([0, 10, 20]);
    expect(travel[2]?.[0]).toEqual({ seconds: 20, metres: 200 });
    expect(nodesSettled).toBeGreaterThan(0);
    expect(onRow).toHaveBeenLastCalledWith(3, 3);
  });

  it('reports unreachable pairs on a one-way street and beyond the limit', async () => {
    // 0 -> 1 -> 2 and 2 -> 1 only: nothing returns to node 0, but node 0 can still be left.
    const oneWay = new TravelMatrixBuilder(
      new FixtureTiles([
        {
          ...STRAIGHT_ROAD,
          edges: [
            { from: 0, to: 1, len: 100, access: ACCESS_CAR },
            { from: 1, to: 2, len: 100, access: ACCESS_CAR },
            { from: 2, to: 1, len: 100, access: ACCESS_CAR },
          ],
        },
      ]),
    );
    const { travel } = await oneWay.build(ROAD_POINTS, options);
    expect(travel[1]?.[0]).toBeNull();
    const short = await builder.build(ROAD_POINTS, { maxSeconds: 15 });
    expect(short.travel[0]?.[2]).toBeNull();
  });

  it('obeys turn restrictions', async () => {
    // Arriving by edge 0 (0 -> 1), the turn onto edge 2 (1 -> 2) is banned.
    const banned = new TravelMatrixBuilder(
      new FixtureTiles([{ ...STRAIGHT_ROAD, turns: [{ outEdge: 2, inEdge: 0, modes: ACCESS_CAR }] }]),
    );
    const { travel } = await banned.build(ROAD_POINTS, options);
    expect(travel[0]?.[2]).toBeNull();
    expect(travel[1]?.[2]?.seconds).toBe(10);
  });

  it('handles two stops at the same place', async () => {
    const { travel } = await builder.build([ROAD_POINTS[0], ROAD_POINTS[2], ROAD_POINTS[2]], options);
    expect(travel[0]?.[1]).toEqual(travel[0]?.[2]);
  });

  it('reports every point that is not near a road and times the others', async () => {
    const { travel, unroutable } = await builder.build([ROAD_POINTS[0], { lat: 0, lon: 0 }, ROAD_POINTS[2]], options);
    expect(unroutable).toEqual([1]);
    expect(travel[0]?.[1]).toBeNull();
    expect(travel[1]).toEqual([null, null, null]);
    expect(travel[0]?.[2]?.seconds).toBe(20);
  });

  it('searches again only for what a new point adds', async () => {
    const fresh = new TravelMatrixBuilder(new FixtureTiles([STRAIGHT_ROAD]));
    await fresh.build([ROAD_POINTS[0], ROAD_POINTS[2]], options);
    const again = await fresh.build([ROAD_POINTS[0], ROAD_POINTS[2]], options);
    expect(again.nodesSettled).toBe(0);
    const more = await fresh.build(ROAD_POINTS, options);
    expect(more.travel[0]?.map((cell) => cell?.seconds)).toEqual([0, 10, 20]);
    expect(more.nodesSettled).toBeGreaterThan(0);
  });
  it('stops when cancelled', async () => {
    await expect(builder.build(ROAD_POINTS, { ...options, signal: AbortSignal.abort() })).rejects.toThrow('abort');
  });
});
