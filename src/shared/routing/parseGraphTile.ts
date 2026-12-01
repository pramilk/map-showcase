import type { GraphTile } from './GraphTile';
import { EDGE_FOREIGN, edgeKey, GRAPH_FORMAT_VERSION, nodeKey, tileKey } from './graphFormat';

const HEADER_BYTES = 48;

type ArrayType<T> = {
  new (buffer: ArrayBuffer, byteOffset: number, length: number): T;
  BYTES_PER_ELEMENT: number;
};

/**
 * Reads one tile. Sections are little-endian and padded to 4 bytes, so each array is a view onto the buffer.
 * The everyday-places sections at the end are not read: routing does not use them.
 */
export function parseGraphTile(buffer: ArrayBuffer): GraphTile {
  if (buffer.byteLength < HEADER_BYTES) throw new Error(`Graph tile too short (${buffer.byteLength} bytes)`);
  const header = new DataView(buffer);
  const version = header.getUint32(0, true);
  // Another version moves every offset, which would route on garbage rather than fail.
  if (version !== GRAPH_FORMAT_VERSION) {
    throw new Error(`Graph format ${version}, but this reader reads format ${GRAPH_FORMAT_VERSION}`);
  }
  const n = header.getUint32(4, true);
  const e = header.getUint32(8, true);
  const f = header.getUint32(12, true);
  const x = header.getUint32(16, true);
  const y = header.getUint32(20, true);
  const baseLon = header.getInt32(24, true);
  const baseLat = header.getInt32(28, true);
  const r = header.getUint32(32, true);

  let offset = HEADER_BYTES;
  function take<T>(Type: ArrayType<T>, count: number): T {
    const bytes = Type.BYTES_PER_ELEMENT * count;
    if (offset + bytes > buffer.byteLength) throw new Error('Graph tile truncated');
    const array = new Type(buffer, offset, count);
    offset += bytes + ((4 - (bytes % 4)) % 4);
    return array;
  }
  const dLon = take(Int32Array, n);
  const dLat = take(Int32Array, n);
  const first = take(Uint32Array, n + 1);
  const nodeFlags = take(Uint8Array, n);
  const to = take(Int32Array, e);
  const len = take(Uint16Array, e);
  const access = take(Uint8Array, e);
  const carKmh = take(Uint8Array, e);
  const bikeKmh = take(Uint8Array, e);
  const bikeHill = take(Uint8Array, e);
  const walkHill = take(Uint8Array, e);
  const brgStart = take(Uint8Array, e);
  const brgEnd = take(Uint8Array, e);
  const edgeFlags = take(Uint8Array, e);
  const foreignDx = take(Int8Array, f);
  const foreignDy = take(Int8Array, f);
  const foreignIndex = take(Uint32Array, f);
  const foreignLon = take(Int32Array, f);
  const foreignLat = take(Int32Array, f);
  const banOut = take(Uint32Array, r);
  const banDx = take(Int8Array, r);
  const banDy = take(Int8Array, r);
  const banIn = take(Uint32Array, r);
  const banModes = take(Uint8Array, r);

  const turnBans = new Map<number, number[]>();
  for (let j = 0; j < r; j++) {
    let list = turnBans.get(banOut[j]!);
    if (!list) {
      list = [];
      turnBans.set(banOut[j]!, list);
    }
    list.push(edgeKey(tileKey(x + banDx[j]!, y + banDy[j]!), banIn[j]!), banModes[j]!);
  }

  // Coordinates are stored as deltas.
  const lon = new Int32Array(n);
  const lat = new Int32Array(n);
  let previousLon = baseLon;
  let previousLat = baseLat;
  for (let i = 0; i < n; i++) {
    previousLon += dLon[i]!;
    previousLat += dLat[i]!;
    lon[i] = previousLon;
    lat[i] = previousLat;
  }

  const key = tileKey(x, y);
  const toKey = new Float64Array(e);
  const toLon = new Int32Array(e);
  const toLat = new Int32Array(e);
  for (let i = 0; i < n; i++) {
    for (let k = first[i]!; k < first[i + 1]!; k++) {
      if (edgeFlags[k]! & EDGE_FOREIGN) {
        const j = to[k]!;
        toKey[k] = nodeKey(tileKey(x + foreignDx[j]!, y + foreignDy[j]!), foreignIndex[j]!);
        toLon[k] = foreignLon[j]!;
        toLat[k] = foreignLat[j]!;
      } else {
        const target = i + to[k]!;
        toKey[k] = nodeKey(key, target);
        toLon[k] = lon[target]!;
        toLat[k] = lat[target]!;
      }
    }
  }

  return {
    n,
    key,
    lon,
    lat,
    first,
    nodeFlags,
    len,
    access,
    carKmh,
    bikeKmh,
    bikeHill,
    walkHill,
    brgStart,
    brgEnd,
    edgeFlags,
    toKey,
    toLon,
    toLat,
    turnBans,
  };
}
