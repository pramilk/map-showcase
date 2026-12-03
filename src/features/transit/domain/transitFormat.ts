// The file a day's timetable is stored in (binaryFile.ts), and the file of walks along the streets that every day of a
// region shares.

import { type Arrays, decodeFile, encodeFile } from './binaryFile';
import type { TransitDay } from './transitDay';
import type { WalkData } from './walkData';

export { BinaryFileError as TransitFormatError } from './binaryFile';

/** 4: the feeds' ids of routes, stops and trips, to match live data to. */
export const TRANSIT_FORMAT_VERSION = 4;
export const WALK_FORMAT_VERSION = 1;

const DAY_LAYOUT = {
  stopLat: Int32Array,
  stopLon: Int32Array,
  patternStart: Uint32Array,
  patternStops: Uint32Array,
  tripPattern: Uint32Array,
  tripRoute: Uint32Array,
  tripHeadsign: Uint32Array,
  tripStart: Uint32Array,
  timeStart: Uint32Array,
  times: Uint16Array,
  shapeStart: Uint32Array,
  shapeLon: Int32Array,
  shapeLat: Int32Array,
  patternShape: Int32Array,
  patternCut: Uint32Array,
} as const;
type DayArrays = Arrays<typeof DAY_LAYOUT>;

export function encodeTransitDay(day: TransitDay): Uint8Array {
  const arrays = Object.fromEntries(Object.keys(DAY_LAYOUT).map((name) => [name, day[name as keyof DayArrays]]));
  const header = Object.fromEntries(Object.entries(day).filter(([name]) => !(name in DAY_LAYOUT)));
  return encodeFile('MSTR', TRANSIT_FORMAT_VERSION, DAY_LAYOUT, header, arrays as DayArrays);
}

export function decodeTransitDay(buffer: ArrayBuffer): TransitDay {
  const { header, arrays } = decodeFile<typeof DAY_LAYOUT, Omit<TransitDay, keyof DayArrays>>(
    buffer,
    'MSTR',
    TRANSIT_FORMAT_VERSION,
    DAY_LAYOUT,
    'transit timetable',
  );
  return { ...header, ...arrays };
}

const WALK_LAYOUT = {
  hexQ: Int32Array,
  hexR: Int32Array,
  hexStart: Uint32Array,
  hexOf: Uint32Array,
  hexTime: Uint16Array,
  changeStart: Uint32Array,
  changeTo: Uint32Array,
  changeTime: Uint16Array,
} as const;
type WalkArrays = Arrays<typeof WALK_LAYOUT>;

export function encodeWalkData(walk: WalkData): Uint8Array {
  const arrays = Object.fromEntries(Object.keys(WALK_LAYOUT).map((name) => [name, walk[name as keyof WalkArrays]]));
  const header = Object.fromEntries(Object.entries(walk).filter(([name]) => !(name in WALK_LAYOUT)));
  return encodeFile('MSTW', WALK_FORMAT_VERSION, WALK_LAYOUT, header, arrays as WalkArrays);
}

export function decodeWalkData(buffer: ArrayBuffer): WalkData {
  const { header, arrays } = decodeFile<typeof WALK_LAYOUT, Omit<WalkData, keyof WalkArrays>>(
    buffer,
    'MSTW',
    WALK_FORMAT_VERSION,
    WALK_LAYOUT,
    'walking',
  );
  return { ...header, ...arrays };
}
