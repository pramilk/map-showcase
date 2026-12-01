import type { LatLon } from '../geo/LatLon';
import type { MapOverlay } from '../map/MapSurface';
import { routeOverlay } from '../map/routeOverlay';
import type { GeoPath } from './GeoPath';
import { straightLegs } from './PathGeometry';

/** The lines of a path as they are drawn, with pins numbered to match the list beside the map. */
export function pathOverlay(
  route: GeoPath,
  lines: readonly (readonly LatLon[])[] = straightLegs(route).map((leg) => leg.line),
): MapOverlay {
  return routeOverlay(
    lines,
    route.points.map((point, index) => ({ point, label: index + 1 })),
  );
}
