import type { LatLon } from '../geo/LatLon';
import { COORD_SCALE } from './graphFormat';

/** A box in the graph's integer coordinates. Searches do not expand roads outside it. */
export interface SearchBounds {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

/** Room for detours beyond the outermost points. */
const MIN_MARGIN_M = 8000;
/**
 * Room for a long way round, such as the road around a bay or a sound. Tried only when no road is found in the usual
 * box, because searching so wide costs far more.
 */
export const DETOUR_MARGIN_M = 90_000;
/** The margin also grows with how spread out the points are. */
const MARGIN_SHARE = 0.25;
const METRES_PER_DEGREE = 111_320;

/**
 * The box holding the points plus a margin for detours (at least `minMargin` metres). Points within one region; no
 * antimeridian handling.
 */
export function boundsAround(points: readonly LatLon[], minMargin = MIN_MARGIN_M): SearchBounds {
  const lats = points.map((point) => point.lat);
  const lons = points.map((point) => point.lon);
  const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
  const lonMetres = METRES_PER_DEGREE * Math.cos((((south + north) / 2) * Math.PI) / 180);
  const spread = Math.hypot((north - south) * METRES_PER_DEGREE, (east - west) * lonMetres);
  const margin = Math.max(minMargin, spread * MARGIN_SHARE);
  return {
    minLon: (west - margin / lonMetres) * COORD_SCALE,
    maxLon: (east + margin / lonMetres) * COORD_SCALE,
    minLat: (south - margin / METRES_PER_DEGREE) * COORD_SCALE,
    maxLat: (north + margin / METRES_PER_DEGREE) * COORD_SCALE,
  };
}
