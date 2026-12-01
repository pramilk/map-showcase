import type { LatLon } from '../geo/LatLon';
import { OneToManySearch, type SearchOptions, type Travel } from './OneToManySearch';
import { boundsAround } from './SearchBounds';
import { type RoadPoint, snapToRoad } from './snapToRoad';
import type { TileProvider } from './TileProvider';
import { UnroutablePointError } from './UnroutablePointError';

export interface TravelMatrix {
  /** `travel[from][to]`; null where there is no route within the time limit. */
  travel: (Travel | null)[][];
  nodesSettled: number;
}

export interface MatrixOptions extends SearchOptions {
  onRow?: (done: number, total: number) => void;
}

/** Drive time and distance between every ordered pair of points: one search per point. */
export class TravelMatrixBuilder {
  readonly #tiles: TileProvider;
  readonly #search: OneToManySearch;

  constructor(tiles: TileProvider) {
    this.#tiles = tiles;
    this.#search = new OneToManySearch(tiles);
  }

  async build(points: readonly LatLon[], options: MatrixOptions): Promise<TravelMatrix> {
    const snapped: RoadPoint[] = [];
    for (const [index, point] of points.entries()) {
      options.signal?.throwIfAborted();
      const road = await snapToRoad(point, this.#tiles);
      if (!road) throw new UnroutablePointError(index);
      snapped.push(road);
    }
    const search = { ...options, bounds: options.bounds ?? boundsAround(points) };
    const travel: (Travel | null)[][] = [];
    let nodesSettled = 0;
    for (const [from, source] of snapped.entries()) {
      const outcome = await this.#search.run(source, snapped, search);
      outcome.travel[from] = { seconds: 0, metres: 0 };
      travel.push(outcome.travel);
      nodesSettled += outcome.nodesSettled;
      options.onRow?.(from + 1, snapped.length);
    }
    return { travel, nodesSettled };
  }
}
