import type { LatLon } from '../geo/LatLon';

/** About a metre: enough for any place on a map, without making addresses long. */
const COORDINATE_DECIMALS = 5;

/** "lat,lon", as written in page addresses. */
export const formatPoint = ({ lat, lon }: LatLon): string =>
  `${lat.toFixed(COORDINATE_DECIMALS)},${lon.toFixed(COORDINATE_DECIMALS)}`;
