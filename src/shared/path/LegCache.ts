import type { LatLon } from '../geo/LatLon';
import type { DrawnLeg } from './PathGeometry';
import type { TravelChoice } from './travelChoice';

const LIMIT = 200;

/** Routes already found, one per pair of points and way of travelling. The oldest are forgotten first. */
export class LegCache {
  readonly #legs = new Map<string, DrawnLeg>();

  get(choice: TravelChoice, from: LatLon, to: LatLon): DrawnLeg | undefined {
    return this.#legs.get(LegCache.#key(choice, from, to));
  }

  set(choice: TravelChoice, from: LatLon, to: LatLon, leg: DrawnLeg): void {
    this.#legs.set(LegCache.#key(choice, from, to), leg);
    if (this.#legs.size <= LIMIT) return;
    const [oldest] = this.#legs.keys();
    if (oldest !== undefined) this.#legs.delete(oldest);
  }

  static #key(choice: TravelChoice, from: LatLon, to: LatLon): string {
    return `${choice}:${from.lat},${from.lon}:${to.lat},${to.lon}`;
  }
}
