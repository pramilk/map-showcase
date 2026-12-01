import type { LatLon } from '../geo/LatLon';
import { ROUTING_GRAPH_ZOOM, tileOf } from './graphFormat';

/** Larger areas are left to load as the searches reach them: much of such a box may never be needed. */
export const MAX_AREA_TILES = 120;

/**
 * The tiles of the box around the points, with one tile to spare on each side: what searches between all of them will
 * mostly read. Empty if that is more than MAX_AREA_TILES.
 */
export function areaTiles(points: readonly LatLon[]): [number, number][] {
  if (points.length === 0) return [];
  const tiles = points.map(({ lat, lon }) => tileOf(lon, lat, ROUTING_GRAPH_ZOOM));
  const xs = tiles.map(([x]) => x);
  const ys = tiles.map(([, y]) => y);
  const [west, east] = [Math.min(...xs) - 1, Math.max(...xs) + 1];
  const [north, south] = [Math.min(...ys) - 1, Math.max(...ys) + 1];
  if ((east - west + 1) * (south - north + 1) > MAX_AREA_TILES) return [];
  return Array.from({ length: east - west + 1 }, (_, i) => west + i).flatMap((x) =>
    Array.from({ length: south - north + 1 }, (_, i): [number, number] => [x, north + i]),
  );
}
