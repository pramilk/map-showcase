// Compares A* with Dijkstra on real data: same answers, how much less work.
//   npm run bench:astar
import { closeSync, openSync, readSync } from 'node:fs';
import { PMTiles, type Source } from 'pmtiles';
import { OneToManySearch } from '../src/shared/routing/OneToManySearch';
import { PmtilesTileProvider } from '../src/shared/routing/PmtilesTileProvider';
import { boundsAround } from '../src/shared/routing/SearchBounds';
import { snapToRoad } from '../src/shared/routing/snapToRoad';
import { TRAVEL_MODES, type TravelMode } from '../src/shared/routing/travelModes';

const ARCHIVE = process.env.ROUTING_ARCHIVE ?? 'D:/code/Demo-Poi/Topaz/tiles/us_routing_v5.2026-10-06.pmtiles';
const file = openSync(ARCHIVE, 'r');
const source: Source = {
  getKey: () => ARCHIVE,
  getBytes: async (offset, length) => {
    const data = new Uint8Array(length);
    readSync(file, data, 0, length, offset);
    return { data: data.buffer };
  },
};
const tiles = new PmtilesTileProvider(new PMTiles(source));
const search = new OneToManySearch(tiles);

const seattle = { lat: 47.6062, lon: -122.3321 };
const cases: [TravelMode, string, { lat: number; lon: number }, { lat: number; lon: number }][] = [
  ['walk', 'Seattle Center', seattle, { lat: 47.6205, lon: -122.3493 }],
  ['bike', 'University to downtown', { lat: 47.6542, lon: -122.308 }, seattle],
  ['drive', 'to Bellevue', seattle, { lat: 47.6101, lon: -122.2015 }],
  ['drive', 'to Tacoma', seattle, { lat: 47.2529, lon: -122.4443 }],
  ['drive', 'across Houston', { lat: 29.7604, lon: -95.3698 }, { lat: 29.9902, lon: -95.3368 }],
];

for (const [mode, name, from, to] of cases) {
  const { profile } = TRAVEL_MODES[mode];
  const start = await snapToRoad(from, tiles, profile.access);
  const end = await snapToRoad(to, tiles, profile.access);
  if (!start || !end) continue;
  const options = { profile, maxSeconds: 36 * 3600, bounds: boundsAround([from, to]) };
  const results: string[] = [];
  for (const [label, toward] of [
    ['Dijkstra', undefined],
    ['A*', end],
  ] as const) {
    // Once to load the tiles, then timed.
    await search.run(start, [end], { ...options, ...(toward && { toward }) });
    const began = performance.now();
    const outcome = await search.run(start, [end], { ...options, ...(toward && { toward }) });
    const seconds = outcome.travel[0]?.seconds ?? Number.NaN;
    results.push(
      `${label}: ${Math.round(performance.now() - began)} ms, ${outcome.nodesSettled} nodes, ${seconds.toFixed(1)} s`,
    );
  }
  console.log(`${mode.padEnd(6)}${name.padEnd(24)}${results.join(' | ')}`);
}
closeSync(file);
