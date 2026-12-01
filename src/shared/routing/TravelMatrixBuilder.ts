import type { LatLon } from '../geo/LatLon';
import { areaTiles } from './areaTiles';
import { carProfile } from './carProfile';
import { OneToManySearch, type SearchOptions, type Travel } from './OneToManySearch';
import { boundsAround, DETOUR_MARGIN_M } from './SearchBounds';
import { snapToRoad } from './snapToRoad';
import type { TileProvider } from './TileProvider';

export interface TravelMatrix {
  /** `travel[from][to]`; null where there is no route within the time limit. */
  travel: (Travel | null)[][];
  /** Points too far from any road to route to or from. */
  unroutable: number[];
  nodesSettled: number;
}

export interface MatrixOptions extends SearchOptions {
  /** Called after each point's search, and awaited, so the caller can report progress and let messages arrive. */
  onRow?: (done: number, total: number) => void | Promise<void>;
}

const keyOf = ({ lat, lon }: LatLon) => `${lat},${lon}`;

/**
 * Travel time and distance between every ordered pair of points: one search per point. Times found are remembered, so
 * building again with a point added only searches for what is new (a pair with no way stays that way even if the area
 * searched later grows). Use one builder per travel profile.
 */
export class TravelMatrixBuilder {
  readonly #tiles: TileProvider;
  readonly #search: OneToManySearch;
  readonly #known = new Map<string, Travel | null>();

  constructor(tiles: TileProvider) {
    this.#tiles = tiles;
    this.#search = new OneToManySearch(tiles);
  }

  async build(points: readonly LatLon[], options: MatrixOptions): Promise<TravelMatrix> {
    const { access } = options.profile ?? carProfile;
    options.signal?.throwIfAborted();
    // Ask for the whole area at once: one at a time as searches reach them, the downloads take far longer.
    for (const [x, y] of areaTiles(points)) {
      const tile = this.#tiles.get(x, y);
      // A search that needs a tile that failed asks for it again.
      if (tile instanceof Promise) tile.catch(() => {});
    }
    const roads = await Promise.all(points.map((point) => snapToRoad(point, this.#tiles, access)));
    const bounds = options.bounds ?? boundsAround(points);
    const travel: (Travel | null)[][] = [];
    let nodesSettled = 0;

    for (const [from, source] of roads.entries()) {
      const keys = points.map((to) => `${options.maxSeconds}:${keyOf(points[from]!)}>${keyOf(to)}`);
      const missing = roads.flatMap((road, to) =>
        source && road && to !== from && !this.#known.has(keys[to]!) ? [{ to, road }] : [],
      );
      if (source && missing.length > 0) {
        const [only] = missing;
        const outcome = await this.#search.run(
          source,
          missing.map(({ road }) => road),
          { ...options, bounds, ...(missing.length === 1 && only && { toward: only.road }) },
        );
        for (const [i, { to }] of missing.entries()) this.#known.set(keys[to]!, outcome.travel[i]!);
        nodesSettled += outcome.nodesSettled;

        // No road inside the usual box may only mean the way round is long, as around water: look again, wider, for
        // those places alone.
        const lost = missing.filter((_, i) => !outcome.travel[i]);
        if (lost.length > 0 && !options.bounds) {
          const [one] = lost;
          const again = await this.#search.run(
            source,
            lost.map(({ road }) => road),
            {
              ...options,
              bounds: boundsAround(points, DETOUR_MARGIN_M),
              ...(lost.length === 1 && one && { toward: one.road }),
            },
          );
          for (const [i, { to }] of lost.entries()) this.#known.set(keys[to]!, again.travel[i]!);
          nodesSettled += again.nodesSettled;
        }
      }
      travel.push(
        roads.map((road, to) => {
          if (!source || !road) return null;
          return to === from ? { seconds: 0, metres: 0 } : this.#known.get(keys[to]!)!;
        }),
      );
      await options.onRow?.(from + 1, points.length);
      options.signal?.throwIfAborted();
    }
    return { travel, unroutable: roads.flatMap((road, index) => (road ? [] : [index])), nodesSettled };
  }
}
