// Walks along the streets around every stop of a region, worked out once when the timetables are built, from the
// site's routing graph. They say which hexagons can be reached on foot from each stop and how long that takes, and
// which other stops are close enough to change to. Hexagons nobody can walk to, out in the water or beyond a freeway
// with no crossing, are simply not there.

export interface WalkData {
  region: string;
  /** The grid the hexagons are on: its plane is centred on this latitude, and hexagons are this size (metres). */
  centreLat: number;
  hexSize: number;
  /** The stops' count, to check the file belongs with the timetables. */
  stops: number;
  /** Every hexagon some stop can be walked to, in axial coordinates. */
  hexQ: Int32Array;
  hexR: Int32Array;
  /** Stop s reaches hexagon hexOf[i] in hexTime[i] seconds, for i in hexStart[s] .. hexStart[s + 1]. */
  hexStart: Uint32Array;
  hexOf: Uint32Array;
  hexTime: Uint16Array;
  /** Stop s can walk to stop changeTo[i] in changeTime[i] seconds, for i in changeStart[s] .. changeStart[s + 1]. */
  changeStart: Uint32Array;
  changeTo: Uint32Array;
  changeTime: Uint16Array;
}

/** Stops, hexagons or anything else, numbered, with the seconds to walk to each: what a walk from one place reaches. */
export interface Walked {
  index: number[];
  seconds: number[];
}

/** Only what is within `maxSeconds` of walking. */
export function within(walked: Walked, maxSeconds: number): Walked {
  const kept: Walked = { index: [], seconds: [] };
  walked.seconds.forEach((seconds, i) => {
    if (seconds > maxSeconds) return;
    kept.index.push(walked.index[i]!);
    kept.seconds.push(seconds);
  });
  return kept;
}
