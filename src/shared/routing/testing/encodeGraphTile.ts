// Test fixture: writes a small tile in the builder's format 5 layout, so routing can be tested on hand-built graphs.
// Adapted from Topaz src/test/graphTileFixture.ts, without places.
import { COORD_SCALE, EDGE_FOREIGN, EDGE_RESTRICTED, GRAPH_FORMAT_VERSION } from '../graphFormat';

export interface FixtureNode {
  lon: number;
  lat: number;
  flags?: number;
}

/** A target node in another tile. */
export interface ForeignTarget {
  dx: number;
  dy: number;
  index: number;
  lon?: number;
  lat?: number;
}

export interface FixtureEdge {
  from: number;
  to: number | ForeignTarget;
  len: number;
  access: number;
  carKmh?: number;
  bikeKmh?: number;
  bikeHill?: number;
  walkHill?: number;
  brgStart?: number;
  brgEnd?: number;
  flags?: number;
}

export interface FixtureTurn {
  /** Index into `edges` of the edge leaving the via node. */
  outEdge: number;
  /** Index of the arriving edge, in this tile. */
  inEdge: number;
  modes: number;
}

export interface FixtureTile {
  x: number;
  y: number;
  nodes: readonly FixtureNode[];
  /** Must be ordered by `from`. */
  edges: readonly FixtureEdge[];
  turns?: readonly FixtureTurn[];
  version?: number;
}

export function encodeGraphTile({ x, y, nodes, edges, turns = [], version = GRAPH_FORMAT_VERSION }: FixtureTile) {
  const n = nodes.length;
  const e = edges.length;
  const foreign = edges.flatMap((edge) => (typeof edge.to === 'number' ? [] : [edge.to]));
  const restricted = new Set(turns.map((turn) => turn.outEdge));
  const fixed = nodes.map((node) => [Math.round(node.lon * COORD_SCALE), Math.round(node.lat * COORD_SCALE)] as const);
  const first = [0, ...nodes.map((_, i) => edges.filter((edge) => edge.from <= i).length)];

  const sections: Uint8Array[] = [];
  const add = (array: ArrayBufferView) => {
    const padded = new Uint8Array(array.byteLength + ((4 - (array.byteLength % 4)) % 4));
    padded.set(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
    sections.push(padded);
  };
  add(Int32Array.from(fixed, ([lon], i) => lon - (fixed[i - 1]?.[0] ?? 0)));
  add(Int32Array.from(fixed, ([, lat], i) => lat - (fixed[i - 1]?.[1] ?? 0)));
  add(Uint32Array.from(first));
  add(Uint8Array.from(nodes, (node) => node.flags ?? 0));
  add(Int32Array.from(edges, (edge) => (typeof edge.to === 'number' ? edge.to - edge.from : foreign.indexOf(edge.to))));
  add(Uint16Array.from(edges, (edge) => edge.len));
  add(Uint8Array.from(edges, (edge) => edge.access));
  add(Uint8Array.from(edges, (edge) => edge.carKmh ?? 36));
  add(Uint8Array.from(edges, (edge) => edge.bikeKmh ?? 15));
  add(Uint8Array.from(edges, (edge) => edge.bikeHill ?? 64));
  add(Uint8Array.from(edges, (edge) => edge.walkHill ?? 64));
  add(Uint8Array.from(edges, (edge) => edge.brgStart ?? 0));
  add(Uint8Array.from(edges, (edge) => edge.brgEnd ?? 0));
  add(
    Uint8Array.from(
      edges,
      (edge, k) =>
        (edge.flags ?? 0) |
        (typeof edge.to === 'number' ? 0 : EDGE_FOREIGN) |
        (restricted.has(k) ? EDGE_RESTRICTED : 0),
    ),
  );
  add(Int8Array.from(foreign, (target) => target.dx));
  add(Int8Array.from(foreign, (target) => target.dy));
  add(Uint32Array.from(foreign, (target) => target.index));
  add(Int32Array.from(foreign, (target) => Math.round((target.lon ?? 0) * COORD_SCALE)));
  add(Int32Array.from(foreign, (target) => Math.round((target.lat ?? 0) * COORD_SCALE)));
  add(Uint32Array.from(turns, (turn) => turn.outEdge));
  add(new Int8Array(turns.length));
  add(new Int8Array(turns.length));
  add(Uint32Array.from(turns, (turn) => turn.inEdge));
  add(Uint8Array.from(turns, (turn) => turn.modes));

  const size = sections.reduce((sum, section) => sum + section.byteLength, 48);
  const buffer = new ArrayBuffer(size);
  const header = new DataView(buffer);
  [version, n, e, foreign.length, x, y, 0, 0, turns.length].forEach((value, i) => {
    header.setUint32(i * 4, value, true);
  });
  let offset = 48;
  for (const section of sections) {
    new Uint8Array(buffer, offset).set(section);
    offset += section.byteLength;
  }
  return buffer;
}
