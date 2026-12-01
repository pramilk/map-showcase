import type { LatLon } from '../geo/LatLon';
import type { GraphTile } from './GraphTile';
import { COORD_SCALE, nodeKey, nodeKeyIndex, nodeKeyTile, splitEdgeKey, tileKeyX, tileKeyY } from './graphFormat';
import type { TileProvider } from './TileProvider';

/** How a search got everywhere, enough to walk any of its routes backwards. */
export interface Arrivals {
  /** Per tile, the edge each settled node was first reached by (-1 at the origin). */
  nodes: ReadonlyMap<number, Float64Array>;
  /** For edges leaving a junction with a banned turn: the edge the junction was reached by to take them. */
  through: ReadonlyMap<number, number>;
}

/** The node an edge leaves from: the last node whose first edge is at or before it. */
function startOf(tile: GraphTile, edge: number): number {
  let low = 0;
  let high = tile.n - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (tile.first[middle]! <= edge) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** The road a search took to a node, origin first. */
export async function tracePath(arrivals: Arrivals, end: number, tiles: TileProvider): Promise<LatLon[]> {
  const points: LatLon[] = [];
  let node = end;
  let edge = arrivals.nodes.get(nodeKeyTile(end))?.[nodeKeyIndex(end)] ?? -1;
  for (;;) {
    const key = nodeKeyTile(node);
    const index = nodeKeyIndex(node);
    const tile = await tiles.get(tileKeyX(key), tileKeyY(key));
    points.push({ lat: tile.lat[index]! / COORD_SCALE, lon: tile.lon[index]! / COORD_SCALE });
    if (edge < 0) return points.reverse();
    const [edgeTile, edgeIndex] = splitEdgeKey(edge);
    const from = await tiles.get(tileKeyX(edgeTile), tileKeyY(edgeTile));
    node = nodeKey(edgeTile, startOf(from, edgeIndex));
    edge = arrivals.through.get(edge) ?? arrivals.nodes.get(edgeTile)?.[nodeKeyIndex(node)] ?? -1;
  }
}
