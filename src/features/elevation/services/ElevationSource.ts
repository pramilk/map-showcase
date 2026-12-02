import type { LatLon } from '../../../shared/geo/LatLon';

export interface ElevationSource {
  /** Metres above sea level for each point, in order. `lengthMetres` sets how much detail is worth fetching. */
  elevations(points: readonly LatLon[], lengthMetres: number, signal: AbortSignal): Promise<number[]>;
  /** Metres above sea level at one place, in as much detail as a map at this zoom shows. */
  elevationAt(point: LatLon, mapZoom: number, signal: AbortSignal): Promise<number>;
}
