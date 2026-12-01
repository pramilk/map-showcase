import type { LatLon } from '../geo/LatLon';
import type { MapOverlay } from '../map/MapSurface';
import { routeOverlay } from '../map/routeOverlay';
import type { GeoPath } from './GeoPath';
import { type DrawnLeg, straightLegs } from './PathGeometry';

/**
 * The legs of a path, with pins numbered to match the list beside the map. `faded` are routes that are being replaced,
 * drawn beneath until the new ones are found.
 */
export function pathOverlay(
  route: GeoPath,
  legs: readonly DrawnLeg[] = straightLegs(route),
  faded: readonly (readonly LatLon[])[] = [],
): MapOverlay {
  return routeOverlay(
    legs.map((leg) => leg.line),
    route.points.map((point, index) => ({ point, label: index + 1 })),
    faded,
  );
}
