import { sphericalDistance } from '../geo/geodesy';
import type { LatLon } from '../geo/LatLon';
import { corridorTiles } from './corridorTiles';
import { OneToManySearch } from './OneToManySearch';
import { RouteError } from './RouteError';
import { boundsAround, DETOUR_MARGIN_M } from './SearchBounds';
import { type RoadPoint, snapToRoad } from './snapToRoad';
import type { TileProvider } from './TileProvider';
import { tracePath } from './tracePath';
import { TRAVEL_MODES, type TravelMode } from './travelModes';

export interface PlannedLeg {
  /** The way to go, from the first requested point to the second. */
  line: LatLon[];
  metres: number;
  seconds: number;
}

/** No leg within the distance limits takes this long, so it only stops runaway searches. */
const MAX_SECONDS = 36 * 3600;

/** Fastest route between two points for one way of travelling. */
export class RoutePlanner {
  readonly #tiles: TileProvider;
  readonly #search: OneToManySearch;

  constructor(tiles: TileProvider) {
    this.#tiles = tiles;
    this.#search = new OneToManySearch(tiles);
  }

  async leg(from: LatLon, to: LatLon, mode: TravelMode, signal?: AbortSignal): Promise<PlannedLeg> {
    const { label, profile, maxLegMetres } = TRAVEL_MODES[mode];
    if (sphericalDistance(from, to) > maxLegMetres) {
      throw new RouteError(`${label} routes are limited to ${maxLegMetres / 1000} km between points. Add a point.`);
    }
    for (const [x, y] of corridorTiles(from, to)) this.#tiles.prefetch?.(x, y);
    const [start, end] = await Promise.all([this.#snap(from, mode), this.#snap(to, mode)]);
    const search = (margin?: number) =>
      this.#search.run(start, [end], {
        profile,
        toward: end,
        maxSeconds: MAX_SECONDS,
        bounds: boundsAround([from, to], margin),
        paths: true,
        ...(signal && { signal }),
      });
    let outcome = await search();
    // No road in the usual box may only mean the way round is long, as around a sound: look again, wider.
    if (!outcome.travel[0]) outcome = await search(DETOUR_MARGIN_M);
    const [travel] = outcome.travel;
    if (!travel || !outcome.arrivals) throw new RouteError('There is no way between two of the points.');
    const road = await tracePath(outcome.arrivals, end.node, this.#tiles);
    return { line: [from, ...road, to], metres: travel.metres, seconds: travel.seconds };
  }

  async #snap(point: LatLon, mode: TravelMode): Promise<RoadPoint> {
    const road = await snapToRoad(point, this.#tiles, TRAVEL_MODES[mode].profile.access);
    if (!road) throw new RouteError('A point is too far from any road or path. Move it closer to one.');
    return road;
  }
}
