import type { LatLon } from '../geo/LatLon';
import { ROUTING_GRAPH_ZOOM, tileOf } from './graphFormat';

/** Longer lines are sampled no more finely than this, to bound what is asked for up front. */
const MAX_STEPS = 24;

/** The tiles a straight line between two points passes through: where a route search is bound to look. */
export function corridorTiles(from: LatLon, to: LatLon): [number, number][] {
  const [x0, y0] = tileOf(from.lon, from.lat, ROUTING_GRAPH_ZOOM);
  const [x1, y1] = tileOf(to.lon, to.lat, ROUTING_GRAPH_ZOOM);
  const steps = Math.min(MAX_STEPS, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1));
  const tiles = new Map<string, [number, number]>();
  for (let i = 0; i <= steps; i++) {
    const lon = from.lon + ((to.lon - from.lon) * i) / steps;
    const lat = from.lat + ((to.lat - from.lat) * i) / steps;
    const tile = tileOf(lon, lat, ROUTING_GRAPH_ZOOM);
    tiles.set(tile.join('/'), tile);
  }
  return [...tiles.values()];
}
