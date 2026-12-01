import { tileKey } from './graphFormat';

/** The parts of one routing tile that routing reads. */
export interface GraphTile {
  /** Node count; 0 for a tile the archive does not have. */
  readonly n: number;
  readonly key: number;
  /** Absolute node coordinates, 1e-7 degrees. */
  readonly lon: Int32Array;
  readonly lat: Int32Array;
  /** Edges leaving node i are `first[i]` .. `first[i + 1] - 1`. */
  readonly first: Uint32Array;
  readonly nodeFlags: Uint8Array;
  /** Metres. */
  readonly len: Uint16Array;
  readonly access: Uint8Array;
  readonly carKmh: Uint8Array;
  readonly bikeKmh: Uint8Array;
  /** Time multipliers times 64, for hills. */
  readonly bikeHill: Uint8Array;
  readonly walkHill: Uint8Array;
  /** Bearings, 256ths of a turn, at the edge's start and end. */
  readonly brgStart: Uint8Array;
  readonly brgEnd: Uint8Array;
  readonly edgeFlags: Uint8Array;
  /** Target of each edge as a global node key, and its coordinates. */
  readonly toKey: Float64Array;
  readonly toLon: Int32Array;
  readonly toLat: Int32Array;
  /** Leaving edge index -> flat [arrival edge key, modes, ...] of banned turns. */
  readonly turnBans: ReadonlyMap<number, readonly number[]>;
}

/** Stand-in for a tile the archive has no entry for (open water, outside coverage). */
export function emptyTile(x: number, y: number): GraphTile {
  const bytes = new Uint8Array(0);
  return {
    n: 0,
    key: tileKey(x, y),
    lon: new Int32Array(0),
    lat: new Int32Array(0),
    first: new Uint32Array(1),
    nodeFlags: bytes,
    len: new Uint16Array(0),
    access: bytes,
    carKmh: bytes,
    bikeKmh: bytes,
    bikeHill: bytes,
    walkHill: bytes,
    brgStart: bytes,
    brgEnd: bytes,
    edgeFlags: bytes,
    toKey: new Float64Array(0),
    toLon: new Int32Array(0),
    toLat: new Int32Array(0),
    turnBans: new Map(),
  };
}
