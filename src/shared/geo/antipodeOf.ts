import { wrapLongitude } from './angles';
import type { LatLon } from './LatLon';

/** The point diametrically opposite on the globe. */
export const antipodeOf = ({ lat, lon }: LatLon): LatLon => ({
  lat: lat === 0 ? 0 : -lat,
  lon: wrapLongitude(lon + 180),
});
