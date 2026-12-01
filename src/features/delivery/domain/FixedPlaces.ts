import type { StopRules } from './Stop';

/**
 * Stops given a visit number are put there outright, so the search only has to order the others. When two ask for the
 * same number, the later one takes the nearest free place.
 */
export class FixedPlaces {
  /** The stops the search may order. */
  readonly free: readonly number[];
  readonly #slots: readonly (number | undefined)[];

  constructor(stops: readonly StopRules[]) {
    const slots = Array.from<unknown, number | undefined>(stops, () => undefined);
    const free: number[] = [];
    stops.forEach(({ place }, index) => {
      if (typeof place !== 'number') {
        free.push(index);
        return;
      }
      const wanted = Math.max(0, Math.min(place, stops.length) - 1);
      for (let away = 0; away < stops.length; away++) {
        const slot = [wanted + away, wanted - away].find(
          (at) => at >= 0 && at < stops.length && slots[at] === undefined,
        );
        if (slot === undefined) continue;
        slots[slot] = index;
        return;
      }
    });
    this.free = free;
    this.#slots = slots;
  }

  /** The whole visit order, given an order for the free stops. */
  fill(freeOrder: readonly number[]): readonly number[] {
    // The usual case, in the search's inner loop: nothing is numbered.
    if (freeOrder.length === this.#slots.length) return freeOrder;
    let next = 0;
    return this.#slots.map((fixed) => fixed ?? freeOrder[next++]!);
  }
}
