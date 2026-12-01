import { sphericalDistance } from '../geo/geodesy';
import type { LatLon } from '../geo/LatLon';
import type { GraphTile } from './GraphTile';
import { ACCESS_CAR, COORD_SCALE, nodeKey, ROUTING_GRAPH_ZOOM, tileOf } from './graphFormat';
import type { TileProvider } from './TileProvider';

/** A point further than this from any usable road node cannot be routed. */
export const MAX_SNAP_M = 500;
/** Look at the point's own tile first, and at its neighbours if nothing is this close. */
const NEAR_ENOUGH_M = 150;
// Nodes outside this box are skipped without a distance calculation.
const BOX_LON = 0.01;
const BOX_LAT = 0.007;

export interface RoadPoint {
  node: number;
  /** Metres from the requested point to the road node. */
  offsetM: number;
  /** Where the node is. */
  lat: number;
  lon: number;
}

function nearestIn(
  tiles: readonly GraphTile[],
  point: LatLon,
  access: number,
  best: RoadPoint | null,
): RoadPoint | null {
  let nearest = best;
  for (const tile of tiles) {
    for (let i = 0; i < tile.n; i++) {
      const lon = tile.lon[i]! / COORD_SCALE;
      const lat = tile.lat[i]! / COORD_SCALE;
      if (Math.abs(lon - point.lon) > BOX_LON || Math.abs(lat - point.lat) > BOX_LAT) continue;
      let usable = false;
      for (let k = tile.first[i]!; k < tile.first[i + 1]!; k++) {
        if (tile.access[k]! & access) {
          usable = true;
          break;
        }
      }
      if (!usable) continue;
      const offsetM = sphericalDistance(point, { lat, lon });
      if (!nearest || offsetM < nearest.offsetM) nearest = { node: nodeKey(tile.key, i), offsetM, lat, lon };
    }
  }
  return nearest;
}

/** The nearest node that can be left by an edge with this access, or null if none is within MAX_SNAP_M. */
export async function snapToRoad(
  point: LatLon,
  tiles: TileProvider,
  access: number = ACCESS_CAR,
): Promise<RoadPoint | null> {
  const [x, y] = tileOf(point.lon, point.lat, ROUTING_GRAPH_ZOOM);
  let best = nearestIn([await tiles.get(x, y)], point, access, null);
  if (!best || best.offsetM > NEAR_ENOUGH_M) {
    const neighbours = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => tiles.get(x + dx, y + dy)));
    best = nearestIn(await Promise.all(neighbours), point, access, best);
  }
  return best && best.offsetM <= MAX_SNAP_M ? best : null;
}
