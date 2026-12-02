import { describe, expect, it } from 'vitest';
import { ACCESS_WALK } from '../../../shared/routing/graphFormat';
import { FixtureTiles } from '../../../shared/routing/testing/FixtureTiles';
import { hexKey } from '../domain/hexGrid';
import { TransitNetwork } from '../domain/TransitNetwork';
import { TransitReach } from '../domain/TransitReach';
import { decodeWalkData, encodeWalkData } from '../domain/transitFormat';
import { MAX_END_WALK_SECONDS } from '../domain/walking';
import { streetWalk } from '../services/streetWalk';
import { sampleFeed } from '../testing/sampleFeed';
import { buildWalks } from './buildWalks';
import { gtfsToDay } from './gtfsToDay';

// One street, 55 m south of the sample's line A–B–C, running from Alpha to Bravo only. Charlie, Delta, Echo and the
// pier are more than 500 m from it, so nobody can walk from them.
const LAT = -0.0005;
const nodes = [0, 0.002, 0.004, 0.006, 0.008, 0.01].map((lon) => ({ lat: LAT, lon }));
const edges = nodes.slice(1).flatMap((_, i) => [
  { from: i, to: i + 1, len: 222, access: ACCESS_WALK },
  { from: i + 1, to: i, len: 222, access: ACCESS_WALK },
]);
const tiles = new FixtureTiles([{ x: 2048, y: 2048, nodes, edges }]);
const day = gtfsToDay([sampleFeed()], { region: 'sample', date: '20261209' });
const stop = (name: string) => day.stopNames.indexOf(name);

describe('walks along the streets', () => {
  it('reaches the stops and hexagons along the street, in the time it takes to walk', async () => {
    const network = new TransitNetwork(day);
    const reach = new TransitReach(network);
    const walked = await streetWalk({ lat: 0, lon: 0 }, tiles, reach.grid, network.stops, MAX_END_WALK_SECONDS);
    expect(walked?.stops.get(stop('Alpha'))).toBeLessThan(60);
    // Five 222 m blocks at 5.1 km/h, and the step to the street at each end.
    expect(walked?.stops.get(stop('Bravo'))).toBeGreaterThan(5 * 156);
    expect(walked?.stops.get(stop('Bravo'))).toBeLessThan(MAX_END_WALK_SECONDS);
    expect(walked?.stops.has(stop('Echo'))).toBe(false);
    expect(await streetWalk({ lat: 0.05, lon: 0.05 }, tiles, reach.grid, network.stops, 900)).toBeNull();
  });

  it('builds the walking file from every stop, leaving out stops with no street near', async () => {
    const { walk, stranded } = await buildWalks(day, tiles);
    expect(stranded.sort()).toEqual(['Charlie', 'Delta', 'Echo', 'Pier']);
    expect(walk.stops).toBe(day.stopNames.length);
    const alpha = stop('Alpha');
    expect((walk.hexStart[alpha + 1] ?? 0) - (walk.hexStart[alpha] ?? 0)).toBeGreaterThan(0);
    expect(walk.hexStart[stop('Echo') + 1]).toBe(walk.hexStart[stop('Echo')]);
    expect(decodeWalkData(encodeWalkData(walk).slice().buffer)).toEqual(walk);
  });

  it('reaches only hexagons someone can walk to', async () => {
    const { walk } = await buildWalks(day, tiles);
    const network = new TransitNetwork(day, walk);
    const reach = new TransitReach(network);
    const walked = await streetWalk({ lat: 0, lon: 0 }, tiles, reach.grid, network.stops, MAX_END_WALK_SECONDS);
    const access = {
      stops: { index: [...(walked?.stops.keys() ?? [])], seconds: [...(walked?.stops.values() ?? [])] },
      hexes: walked?.hexes ?? new Map(),
    };
    const result = reach.reach({ leave: 8 * 3600, windowMinutes: 0, maxMinutes: 30 }, access);
    const reached = new Set(Array.from(result.q, (q, i) => hexKey(q, result.r[i] ?? 0)));
    const hexAt = (name: string) => {
      const { q, r } = reach.grid.at(network.stopX[stop(name)] ?? 0, network.stopY[stop(name)] ?? 0);
      return hexKey(q, r);
    };
    expect(reached.has(hexAt('Bravo'))).toBe(true);
    // The bus gets to Charlie and Echo, but with no street there, nobody can walk on from them.
    expect(reached.has(hexAt('Charlie'))).toBe(false);
    expect(reached.has(hexAt('Echo'))).toBe(false);
  });
});
