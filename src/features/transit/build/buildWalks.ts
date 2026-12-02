// Walks along the streets from every stop of a region, for the walking file (walkData.ts). Run when the timetables
// are built, on the site's routing graph; a few minutes for a city of several thousand stops.

import type { TileProvider } from '../../../shared/routing/TileProvider';
import { HexGrid, hexOfKey } from '../domain/hexGrid';
import { placeStops } from '../domain/TransitNetwork';
import { HEX_SIZE } from '../domain/TransitReach';
import type { TransitDay } from '../domain/transitDay';
import type { WalkData } from '../domain/walkData';
import { MAX_CHANGE_WALK_SECONDS, MAX_END_WALK_SECONDS } from '../domain/walking';
import { streetWalk } from '../services/streetWalk';

export interface WalkBuild {
  walk: WalkData;
  /** Stops with no street to walk on near them, which reach no hexagon. */
  stranded: string[];
}

export async function buildWalks(
  day: TransitDay,
  tiles: TileProvider,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<WalkBuild> {
  const { plane, stops } = placeStops(day);
  const grid = new HexGrid(plane, HEX_SIZE);
  const count = day.stopNames.length;

  const hexIndex = new Map<number, number>();
  const hexQ: number[] = [];
  const hexR: number[] = [];
  const hexStart = new Uint32Array(count + 1);
  const hexOf: number[] = [];
  const hexTime: number[] = [];
  const changeStart = new Uint32Array(count + 1);
  const changeTo: number[] = [];
  const changeTime: number[] = [];
  const stranded: string[] = [];

  for (let s = 0; s < count; s++) {
    hexStart[s] = hexOf.length;
    changeStart[s] = changeTo.length;
    const place = { lat: (day.stopLat[s] as number) / 1e6, lon: (day.stopLon[s] as number) / 1e6 };
    const walked = await streetWalk(place, tiles, grid, stops, MAX_END_WALK_SECONDS);
    if (!walked) {
      stranded.push(day.stopNames[s] ?? String(s));
      continue;
    }
    for (const [key, seconds] of walked.hexes) {
      let h = hexIndex.get(key);
      if (h === undefined) {
        h = hexQ.length;
        hexIndex.set(key, h);
        const { q, r } = hexOfKey(key);
        hexQ.push(q);
        hexR.push(r);
      }
      hexOf.push(h);
      hexTime.push(seconds);
    }
    for (const [other, seconds] of walked.stops) {
      if (other !== s && seconds <= MAX_CHANGE_WALK_SECONDS) {
        changeTo.push(other);
        changeTime.push(seconds);
      }
    }
    if (s % 250 === 0) onProgress(s, count);
  }
  hexStart[count] = hexOf.length;
  changeStart[count] = changeTo.length;
  onProgress(count, count);

  return {
    walk: {
      region: day.region,
      centreLat: plane.centreLat,
      hexSize: HEX_SIZE,
      stops: count,
      hexQ: Int32Array.from(hexQ),
      hexR: Int32Array.from(hexR),
      hexStart,
      hexOf: Uint32Array.from(hexOf),
      hexTime: Uint16Array.from(hexTime),
      changeStart,
      changeTo: Uint32Array.from(changeTo),
      changeTime: Uint16Array.from(changeTime),
    },
    stranded,
  };
}
