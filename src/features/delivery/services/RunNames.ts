import { formatPoint } from '../../../shared/url/formatPoint';
import type { DeliveryDraft } from '../domain/DeliveryDraft';

const KEY = 'run-names';

/**
 * Remembers, in this browser only, what the places of the current run are called, so a reload shows addresses and not
 * coordinates. Names stay out of the page address. Only the current run is kept: clearing it forgets them.
 */
export class RunNames {
  readonly #storage: () => Storage;

  constructor(storage: () => Storage = () => window.localStorage) {
    this.#storage = storage;
  }

  /** Names by position, as written in addresses. */
  read(): Map<string, string> {
    try {
      const stored: unknown = JSON.parse(this.#storage().getItem(KEY) ?? '{}');
      const entries = Object.entries((stored ?? {}) as Record<string, unknown>);
      return new Map(entries.flatMap(([at, name]) => (typeof name === 'string' ? [[at, name]] : [])));
    } catch {
      return new Map();
    }
  }

  write({ start, startName, stops }: DeliveryDraft): void {
    const places = [{ point: start, name: startName }, ...stops];
    const names = places.flatMap(({ point, name }) => (point && name ? [[formatPoint(point), name]] : []));
    try {
      if (names.length === 0) this.#storage().removeItem(KEY);
      else this.#storage().setItem(KEY, JSON.stringify(Object.fromEntries(names)));
    } catch {
      // Without storage the names last as long as the page.
    }
  }
}
