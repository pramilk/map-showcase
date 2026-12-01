import type { LatLon } from '../geo/LatLon';

export interface NewPlace {
  point: LatLon;
  name: string;
  /** Whether it was a priority when saved, to be one again when added. */
  priority?: boolean | undefined;
}

export interface SavedPlace extends NewPlace {
  id: string;
}
