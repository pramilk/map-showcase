// Every land mass moved to the other side of the world, ready to draw on a flat map.
import type { Feature, Position } from 'geojson';
import type { CountryShape } from '../../../shared/world/worldCountries110m';
import { countryGeometry } from './antipode';

/**
 * Keeps neighbouring points of a ring less than half a turn apart, letting longitudes run past ±180. A flat map then
 * draws a shape that crosses the date line in one piece instead of stretching it round the world.
 */
export function unwrapRing(ring: readonly Position[]): Position[] {
  let previous: number | undefined;
  return ring.map(([lon = 0, lat = 0]) => {
    const next = previous === undefined ? lon : lon - 360 * Math.round((lon - previous) / 360);
    previous = next;
    return [next, lat];
  });
}

/** Each point reflected through the centre of the Earth. */
const flip = ([lon = 0, lat = 0]: Position): Position => [lon > 0 ? lon - 180 : lon + 180, -lat];

export const antipodalLand = (shapes: readonly CountryShape[]): Feature[] =>
  shapes.map((shape) => ({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiPolygon',
      coordinates: countryGeometry(shape).coordinates.map((polygon) =>
        polygon.map((ring) => unwrapRing(ring.map(flip))),
      ),
    },
  }));
