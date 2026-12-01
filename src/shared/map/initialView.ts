import type { LatLon } from '../geo/LatLon';

/** The meta tag the Worker fills with the visitor's approximate position, as "lon,lat". */
export const INITIAL_VIEW_META = 'initial-view';

const MERCATOR_MAX_LAT = 85.051129;

/** The tag's content is untrusted page text; anything but a valid position is ignored. */
export function parseInitialView(content: string | null | undefined): LatLon | null {
  const parts = (content ?? '').split(',');
  // Number('') is 0, so blank parts are rejected first.
  if (parts.length !== 2 || parts.some((part) => part.trim() === '')) return null;
  const lon = Number(parts[0]);
  const lat = Number(parts[1]);
  return Math.abs(lon) <= 180 && Math.abs(lat) <= MERCATOR_MAX_LAT ? { lat, lon } : null;
}
