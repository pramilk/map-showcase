import { parseLatLon } from '../geo/parseLatLon';
import { formatPoint } from '../url/formatPoint';
import type { PlaceRepository } from './PlaceRepository';
import type { NewPlace, SavedPlace } from './SavedPlace';

const KEY = 'saved-places';
export const MAX_SAVED = 500;

/** Reads one stored entry, which may be anything: storage can be edited by hand. */
function read(entry: unknown): SavedPlace | null {
  const { name, lat, lon, priority } = (entry ?? {}) as Record<string, unknown>;
  const point = parseLatLon(`${lat},${lon}`);
  return point && typeof name === 'string'
    ? { id: formatPoint(point), name, point, ...(priority === true && { priority }) }
    : null;
}

/** Saved places in this browser's local storage, and nowhere else. */
export class BrowserPlaceRepository implements PlaceRepository {
  readonly #storage: () => Storage;

  constructor(storage: () => Storage = () => window.localStorage) {
    this.#storage = storage;
  }

  async list(): Promise<SavedPlace[]> {
    try {
      const stored: unknown = JSON.parse(this.#storage().getItem(KEY) ?? '[]');
      return Array.isArray(stored) ? stored.flatMap((entry) => read(entry) ?? []) : [];
    } catch {
      // Blocked storage or unreadable content: there is nothing to show.
      return [];
    }
  }

  async save(places: readonly NewPlace[]): Promise<SavedPlace[]> {
    const saved = new Map((await this.list()).map((place) => [place.id, place]));
    for (const { point, name, priority } of places) {
      const id = formatPoint(point);
      saved.set(id, { id, name, point, ...(priority && { priority }) });
    }
    return this.#write([...saved.values()].slice(0, MAX_SAVED));
  }

  async remove(id: string): Promise<SavedPlace[]> {
    return this.#write((await this.list()).filter((place) => place.id !== id));
  }

  async clear(): Promise<SavedPlace[]> {
    return this.#write([]);
  }

  #write(places: SavedPlace[]): SavedPlace[] {
    const entries = places.map(({ name, point, priority }) => ({
      name,
      lat: point.lat,
      lon: point.lon,
      ...(priority && { priority }),
    }));
    try {
      if (entries.length === 0) this.#storage().removeItem(KEY);
      else this.#storage().setItem(KEY, JSON.stringify(entries));
    } catch {
      throw new Error('This browser is not letting the site save places.');
    }
    return places;
  }
}
