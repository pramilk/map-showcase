// Times the travel-time matrix against a local routing archive, one case per run:
//   npm run bench:matrix -- <city> <radius km> <stops>
// Set ROUTING_ARCHIVE to the .pmtiles file. Reads from disk, so network time is not included: the script reports
// the requests and bytes a browser would have to fetch instead.
import { closeSync, openSync, readSync } from 'node:fs';
import { PMTiles, type Source } from 'pmtiles';
import type { LatLon } from '../src/shared/geo/LatLon';
import { PmtilesTileProvider } from '../src/shared/routing/PmtilesTileProvider';
import { snapToRoad } from '../src/shared/routing/snapToRoad';
import { TravelMatrixBuilder } from '../src/shared/routing/TravelMatrixBuilder';

const ARCHIVE = process.env.ROUTING_ARCHIVE ?? 'D:/code/Demo-Poi/Topaz/tiles/us_routing_v5.2026-10-06.pmtiles';
const CITIES: Record<string, LatLon> = {
  seattle: { lat: 47.62, lon: -122.33 },
  houston: { lat: 29.76, lon: -95.37 },
  'los-angeles': { lat: 34.05, lon: -118.25 },
};
const MAX_SECONDS = 3 * 3600;

class FileSource implements Source {
  requests = 0;
  bytes = 0;
  readonly #file = openSync(ARCHIVE, 'r');

  getKey() {
    return ARCHIVE;
  }

  async getBytes(offset: number, length: number) {
    const data = new Uint8Array(length);
    const read = readSync(this.#file, data, 0, length, offset);
    this.requests++;
    this.bytes += read;
    return { data: data.buffer };
  }

  close() {
    closeSync(this.#file);
  }
}

/** Repeatable pseudo-random numbers (mulberry32). */
function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random points within `radiusKm` of the centre that are near a road. */
async function stopsAround(centre: LatLon, radiusKm: number, count: number): Promise<LatLon[]> {
  const source = new FileSource();
  const tiles = new PmtilesTileProvider(new PMTiles(source));
  const random = randomFrom(count * 1000 + radiusKm);
  const stops: LatLon[] = [];
  while (stops.length < count) {
    const distance = radiusKm * Math.sqrt(random());
    const angle = random() * 2 * Math.PI;
    const point = {
      lat: centre.lat + (distance * Math.sin(angle)) / 111.32,
      lon: centre.lon + (distance * Math.cos(angle)) / (111.32 * Math.cos((centre.lat * Math.PI) / 180)),
    };
    if (await snapToRoad(point, tiles)) stops.push(point);
  }
  source.close();
  return stops;
}

const [city = 'seattle', radius = '8', count = '30'] = process.argv.slice(2);
const centre = CITIES[city];
if (!centre) throw new Error(`Unknown city ${city}. One of: ${Object.keys(CITIES).join(', ')}`);

const stops = await stopsAround(centre, Number(radius), Number(count));
const source = new FileSource();
const builder = new TravelMatrixBuilder(new PmtilesTileProvider(new PMTiles(source)));
let last = performance.now();
const start = last;
const { travel, nodesSettled } = await builder.build(stops, {
  maxSeconds: MAX_SECONDS,
  onRow: (done) => {
    const now = performance.now();
    console.log(`  search ${done}: ${Math.round(now - last)} ms`);
    last = now;
  },
});
const cells = travel.flat();
const reached = cells.filter((cell) => cell !== null);
console.log(
  JSON.stringify({
    city,
    radiusKm: Number(radius),
    stops: stops.length,
    coldSeconds: +((performance.now() - start) / 1000).toFixed(1),
    millionNodes: +(nodesSettled / 1e6).toFixed(1),
    requests: source.requests,
    megabytes: +(source.bytes / 1e6).toFixed(1),
    unreachablePairs: cells.length - reached.length,
    longestMinutes: Math.round(Math.max(...reached.map((cell) => cell.seconds)) / 60),
    memoryMegabytes: Math.round(process.memoryUsage().rss / 1e6),
  }),
);
source.close();
