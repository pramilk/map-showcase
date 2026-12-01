import type { LatLon } from '../../../shared/geo/LatLon';

export interface ElevationSource {
  /** Metres above sea level for each point, in order. `lengthMetres` sets how much detail is worth fetching. */
  elevations(points: readonly LatLon[], lengthMetres: number, signal: AbortSignal): Promise<number[]>;
}
