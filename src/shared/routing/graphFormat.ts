// Constants and key packing of the routing graph, format 5, as written by Topaz's tiles/routing/build_graph.py.
// This reader and the archive change together: GRAPH_FORMAT_VERSION is the contract between them.

export const GRAPH_FORMAT_VERSION = 5;
export const ROUTING_GRAPH_ZOOM = 12;
/** Coordinates are stored as integer 1e-7 degrees. */
export const COORD_SCALE = 1e7;

/** Access bits, per edge; also the mode mask of a turn restriction row. */
export const ACCESS_WALK = 1;
export const ACCESS_BIKE = 2;
export const ACCESS_CAR = 4;

// Node flags: bits 3-7 hold the node's car-road degree.
export const NODE_SIGNAL = 1;
export const NODE_STOP = 2;
/** A split inside one road (tile entry or bend), not an intersection. */
export const NODE_PASS_THROUGH = 4;
export const NODE_DEGREE_SHIFT = 3;

export const EDGE_MOTORWAY = 1;
/** At least one turn restriction row names this edge as the one leaving. */
export const EDGE_RESTRICTED = 4;
/** `to` indexes the foreign table: the target node is in another tile. */
export const EDGE_FOREIGN = 0x80;

// Nodes per tile are capped below 2^21 and edges below 2^24 by the builder, and a z12 tile key is below 2^28,
// so every key fits a double exactly.
const TILE_KEY_Y = 65536;
const NODE_KEY_TILE = 2 ** 21;
const EDGE_KEY_TILE = 2 ** 24;

export const tileKey = (x: number, y: number) => x * TILE_KEY_Y + y;
export const tileKeyX = (key: number) => Math.floor(key / TILE_KEY_Y);
export const tileKeyY = (key: number) => key % TILE_KEY_Y;
export const nodeKey = (tile: number, index: number) => tile * NODE_KEY_TILE + index;
export const nodeKeyTile = (key: number) => Math.floor(key / NODE_KEY_TILE);
export const nodeKeyIndex = (key: number) => key % NODE_KEY_TILE;
/** A directed edge, identified globally (turn restrictions compare these). */
export const edgeKey = (tile: number, index: number) => tile * EDGE_KEY_TILE + index;
/** [tile key, edge index] of an edge key. */
export const splitEdgeKey = (key: number): [number, number] => [Math.floor(key / EDGE_KEY_TILE), key % EDGE_KEY_TILE];

/** Slippy-map tile holding a point. */
export function tileOf(lon: number, lat: number, zoom: number): [number, number] {
  const n = 2 ** zoom;
  const radians = (lat * Math.PI) / 180;
  return [
    Math.floor(((lon + 180) / 360) * n),
    Math.floor(((1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2) * n),
  ];
}
