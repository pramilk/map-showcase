// Walking at either end of a ride and between stops. Without a street network the distance is the straight line made
// a little longer, as streets seldom run straight to where you are going.

import { WALK_METRES_PER_SECOND } from '../../../shared/routing/walkProfile';

/** The site's walking pace, 5.1 km/h, as on the routing graph. */
export { WALK_METRES_PER_SECOND };
/** How much longer a walk on streets is than the straight line, on average in a city grid. */
export const DETOUR = 1.3;
/** The longest walk to the first stop, or from the last. */
export const MAX_END_WALK_SECONDS = 15 * 60;
/** The longest walk between two stops to change. */
export const MAX_CHANGE_WALK_SECONDS = 6 * 60;
/** Time allowed to get off one vehicle and onto another at the same stop, as journey planners commonly allow. */
export const CHANGE_SECONDS = 120;

export const walkSeconds = (metres: number) => Math.round((metres * DETOUR) / WALK_METRES_PER_SECOND);
export const walkableMetres = (seconds: number) => (seconds * WALK_METRES_PER_SECOND) / DETOUR;

/**
 * Flat metres around a region's centre: east and north. Over a city the error against the true distance is far below
 * the guess made by DETOUR.
 */
export class LocalPlane {
  readonly #metresPerLon: number;
  readonly #metresPerLat = 111_132;

  constructor(readonly centreLat: number) {
    this.#metresPerLon = 111_320 * Math.cos((centreLat * Math.PI) / 180);
  }

  x(lon: number): number {
    return lon * this.#metresPerLon;
  }
  y(lat: number): number {
    return lat * this.#metresPerLat;
  }
  lon(x: number): number {
    return x / this.#metresPerLon;
  }
  lat(y: number): number {
    return y / this.#metresPerLat;
  }
}

/** Points in square cells, to find those near a place without looking at them all. */
export class PointGrid {
  readonly #cell: number;
  readonly #cells = new Map<number, number[]>();

  constructor(
    readonly xs: Float64Array,
    readonly ys: Float64Array,
    cellMetres: number,
  ) {
    this.#cell = cellMetres;
    for (let i = 0; i < xs.length; i++) {
      const key = this.#key(Math.floor((xs[i] as number) / cellMetres), Math.floor((ys[i] as number) / cellMetres));
      const list = this.#cells.get(key);
      if (list) list.push(i);
      else this.#cells.set(key, [i]);
    }
  }

  #key(column: number, row: number): number {
    // Exact for any cell on Earth down to 1 m cells: both parts stay below 2 million.
    return (column + 1e6) * 2e6 + (row + 1e6);
  }

  /** Calls `found` with each point within `radius` metres of (x, y) and its distance. */
  near(x: number, y: number, radius: number, found: (index: number, metres: number) => void): void {
    const reach = Math.ceil(radius / this.#cell);
    const column = Math.floor(x / this.#cell);
    const row = Math.floor(y / this.#cell);
    const limit = radius * radius;
    for (let c = column - reach; c <= column + reach; c++) {
      for (let r = row - reach; r <= row + reach; r++) {
        const list = this.#cells.get(this.#key(c, r));
        if (!list) continue;
        for (const index of list) {
          const dx = (this.xs[index] as number) - x;
          const dy = (this.ys[index] as number) - y;
          const squared = dx * dx + dy * dy;
          if (squared <= limit) found(index, Math.sqrt(squared));
        }
      }
    }
  }
}
