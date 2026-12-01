import type { NewPlace, SavedPlace } from './SavedPlace';

/**
 * Where saved places are kept. Asynchronous, so that browser storage can later be swapped for a server without
 * changing callers. Each call returns all places as they then are. Saved places are personal data: they must never go
 * into addresses, logs or analytics.
 */
export interface PlaceRepository {
  list(): Promise<SavedPlace[]>;
  /** Adds places; one at a position already saved renames it. */
  save(places: readonly NewPlace[]): Promise<SavedPlace[]>;
  remove(id: string): Promise<SavedPlace[]>;
  clear(): Promise<SavedPlace[]>;
}
