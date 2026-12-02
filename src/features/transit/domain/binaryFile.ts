// The container of the transit files: a short JSON header for names and small tables, then number arrays as they sit
// in memory, so the browser reads them without copying. The build gzips each file; the browser unzips it as it arrives.
//
// Layout: four magic letters, version (u32), header length (u32), header (UTF-8 JSON), padding to 4 bytes, then each
// array in the order the header lists them, each starting on a 4-byte boundary. Numbers are little-endian.

type ArrayKind = Int32ArrayConstructor | Uint32ArrayConstructor | Uint16ArrayConstructor;
type ArrayOf<K> = K extends Int32ArrayConstructor
  ? Int32Array
  : K extends Uint32ArrayConstructor
    ? Uint32Array
    : Uint16Array;
export type Layout = Record<string, ArrayKind>;
export type Arrays<L extends Layout> = { [N in keyof L]: ArrayOf<L[N]> };

export class BinaryFileError extends Error {}

const padded = (length: number) => Math.ceil(length / 4) * 4;

export function encodeFile<L extends Layout>(
  magic: string,
  version: number,
  layout: L,
  header: object,
  arrays: Arrays<L>,
): Uint8Array {
  const names = Object.keys(layout) as (keyof L & string)[];
  const lengths = Object.fromEntries(names.map((name) => [name, arrays[name].length]));
  const json = new TextEncoder().encode(JSON.stringify({ ...header, lengths }));
  const start = padded(12 + json.length);
  const size = names.reduce((total, name) => total + padded(arrays[name].byteLength), start);

  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  out.set(new TextEncoder().encode(magic), 0);
  view.setUint32(4, version, true);
  view.setUint32(8, json.length, true);
  out.set(json, 12);
  let offset = start;
  for (const name of names) {
    const array = arrays[name];
    out.set(new Uint8Array(array.buffer, array.byteOffset, array.byteLength), offset);
    offset += padded(array.byteLength);
  }
  return out;
}

export function decodeFile<L extends Layout, H>(
  buffer: ArrayBuffer,
  magic: string,
  version: number,
  layout: L,
  what: string,
): { header: H; arrays: Arrays<L> } {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 12 || new TextDecoder().decode(bytes.subarray(0, 4)) !== magic) {
    throw new BinaryFileError(`This is not a ${what} file.`);
  }
  const view = new DataView(buffer);
  const found = view.getUint32(4, true);
  if (found !== version)
    throw new BinaryFileError(`${what[0]?.toUpperCase()}${what.slice(1)} format ${found} is not supported.`);
  const jsonLength = view.getUint32(8, true);
  if (12 + jsonLength > bytes.length) throw new BinaryFileError(`The ${what} file is cut short.`);
  const { lengths, ...header } = JSON.parse(new TextDecoder().decode(bytes.subarray(12, 12 + jsonLength))) as {
    lengths: Record<string, number>;
  };

  let offset = padded(12 + jsonLength);
  const arrays = {} as Record<string, Int32Array | Uint32Array | Uint16Array>;
  for (const [name, Kind] of Object.entries(layout)) {
    const length = lengths[name] ?? 0;
    if (offset + length * Kind.BYTES_PER_ELEMENT > buffer.byteLength)
      throw new BinaryFileError(`The ${what} file is cut short.`);
    arrays[name] = new Kind(buffer, offset, length);
    offset += padded(length * Kind.BYTES_PER_ELEMENT);
  }
  return { header: header as H, arrays: arrays as Arrays<L> };
}
