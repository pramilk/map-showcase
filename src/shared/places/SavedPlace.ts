import type { LatLon } from '../geo/LatLon';

export interface NewPlace {
  point: LatLon;
  name: string;
}

export interface SavedPlace extends NewPlace {
  id: string;
}
