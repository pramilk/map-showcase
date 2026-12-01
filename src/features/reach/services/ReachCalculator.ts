import type { LatLon } from '../../../shared/geo/LatLon';
import { areaTiles } from '../../../shared/routing/areaTiles';
import { OneToManySearch } from '../../../shared/routing/OneToManySearch';
import { RouteError } from '../../../shared/routing/RouteError';
import { snapToRoad } from '../../../shared/routing/snapToRoad';
import type { TileProvider } from '../../../shared/routing/TileProvider';
import { TRAVEL_MODES, type TravelMode } from '../../../shared/routing/travelModes';
import { walkProfile } from '../../../shared/routing/walkProfile';
import { type Area, outlineArea } from '../domain/outlineArea';
import { REACH_STYLES } from '../domain/reachModes';
import { buildTimeGrid, type Road } from '../domain/TimeGrid';

const METRES_PER_DEGREE = 111_320;

export interface Reach extends Area {
  mode: TravelMode;
}

/** How far one way of travelling gets from a place in a given time. */
export class ReachCalculator {
  readonly #tiles: TileProvider;
  readonly #search: OneToManySearch;

  constructor(tiles: TileProvider) {
    this.#tiles = tiles;
    this.#search = new OneToManySearch(tiles);
  }

  async reach(origin: LatLon, mode: TravelMode, minutes: number, signal: AbortSignal): Promise<Reach> {
    const { profile, label } = TRAVEL_MODES[mode];
    const { cellMetres, likelyMetresPerSecond } = REACH_STYLES[mode];
    const maxSeconds = minutes * 60;
    this.#fetchAhead(origin, maxSeconds * likelyMetresPerSecond);
    const start = await snapToRoad(origin, this.#tiles, profile.access);
    if (!start)
      throw new RouteError(`There is no road to ${label.toLowerCase()} on near the pin. Move it closer to one.`);

    const roads: Road[] = [];
    await this.#search.run(start, [], {
      profile,
      maxSeconds,
      signal,
      onEdge: (...road) => roads.push(road),
    });
    const grid = buildTimeGrid(roads, {
      maxSeconds,
      cellMetres,
      latitude: origin.lat,
      metresPerSecond: walkProfile.maxMetresPerSecond,
    });
    if (!grid) return { mode, shape: { type: 'MultiPolygon', coordinates: [] }, squareMetres: 0 };
    return { mode, ...outlineArea(grid, maxSeconds, cellMetres) };
  }

  /** Asks for the tiles around the pin at once, rather than one by one as the search reaches them. */
  #fetchAhead({ lat, lon }: LatLon, metres: number): void {
    const north = metres / METRES_PER_DEGREE;
    const east = north / Math.cos((lat * Math.PI) / 180);
    for (const [x, y] of areaTiles([
      { lat: lat - north / 2, lon: lon - east / 2 },
      { lat: lat + north / 2, lon: lon + east / 2 },
    ])) {
      const tile = this.#tiles.get(x, y);
      // A search that needs a tile that failed asks for it again.
      if (tile instanceof Promise) tile.catch(() => {});
    }
  }
}
