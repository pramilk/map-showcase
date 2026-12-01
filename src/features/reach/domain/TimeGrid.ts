// Ported from Topaz src/lib/isochrone/contour.ts: travel times along roads are written onto a grid, and spread a
// couple of cells at walking pace to cover the ground between roads.

const METRES_PER_DEGREE = 111_320;
/** Empty cells around the reached area, so every outline closes. */
const PAD_CELLS = 3;
/** Passes of the spread from road cells into their neighbours. */
const SPREAD_CELLS = 2;
const SAMPLES_PER_CELL = 2;
/** A road is no longer sampled once past the limit by this factor. */
const OVERRUN = 1.2;

/** A road followed by a search: its two ends, and the time to reach each. */
export type Road = readonly [
  fromLon: number,
  fromLat: number,
  toLon: number,
  toLat: number,
  fromSeconds: number,
  toSeconds: number,
];

export interface TimeGrid {
  /** Seconds to reach each cell, row 0 at the north edge; Infinity where not reached. */
  seconds: Float64Array;
  width: number;
  height: number;
  /** Longitude of the west edge and latitude of the north edge. */
  west: number;
  north: number;
  cellLon: number;
  cellLat: number;
}

interface Options {
  maxSeconds: number;
  cellMetres: number;
  /** Where the area is, for how wide a degree of longitude is there. */
  latitude: number;
  /** Pace over the ground between roads. */
  metresPerSecond: number;
}

/** The grid of the roads reached within the limit, or null if there are none. */
export function buildTimeGrid(roads: readonly Road[], options: Options): TimeGrid | null {
  const { maxSeconds, cellMetres, latitude, metresPerSecond } = options;
  const within = roads.filter((road) => road[4] <= maxSeconds);
  if (within.length === 0) return null;
  let [minLon, minLat, maxLon, maxLat] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [aLon, aLat, bLon, bLat] of within) {
    minLon = Math.min(minLon, aLon, bLon);
    maxLon = Math.max(maxLon, aLon, bLon);
    minLat = Math.min(minLat, aLat, bLat);
    maxLat = Math.max(maxLat, aLat, bLat);
  }

  const cellLat = cellMetres / METRES_PER_DEGREE;
  const metresPerLonDegree = METRES_PER_DEGREE * Math.cos((latitude * Math.PI) / 180);
  const cellLon = cellMetres / metresPerLonDegree;
  const width = Math.ceil((maxLon - minLon) / cellLon) + 2 * PAD_CELLS + 1;
  const height = Math.ceil((maxLat - minLat) / cellLat) + 2 * PAD_CELLS + 1;
  const west = minLon - PAD_CELLS * cellLon;
  const north = maxLat + PAD_CELLS * cellLat;
  const grid = new Float64Array(width * height).fill(Infinity);
  const mark = (x: number, y: number, seconds: number) => {
    const index = y * width + x;
    if (seconds < grid[index]!) grid[index] = seconds;
  };

  for (const [aLon, aLat, bLon, bLat, a, b] of within) {
    const length = Math.hypot((bLon - aLon) * metresPerLonDegree, (bLat - aLat) * METRES_PER_DEGREE);
    const steps = Math.max(1, Math.ceil(length / (cellMetres / SAMPLES_PER_CELL)));
    let previous: [number, number] | null = null;
    for (let k = 0; k <= steps; k++) {
      const share = k / steps;
      const seconds = a + share * (b - a);
      if (seconds > maxSeconds * OVERRUN) break;
      const x = Math.floor((aLon + share * (bLon - aLon) - west) / cellLon);
      const y = Math.floor((north - (aLat + share * (bLat - aLat))) / cellLat);
      mark(x, y, seconds);
      // A diagonal step leaves two cells touching only at a corner, which the outline would split into islands.
      if (previous && previous[0] !== x && previous[1] !== y) mark(previous[0], y, seconds);
      previous = [x, y];
    }
  }

  const step = cellMetres / metresPerSecond;
  const diagonal = step * Math.SQRT2;
  let current = grid;
  for (let pass = 0; pass < SPREAD_CELLS; pass++) {
    const next = current.slice();
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        next[i] = Math.min(
          current[i]!,
          Math.min(current[i - 1]!, current[i + 1]!, current[i - width]!, current[i + width]!) + step,
          Math.min(current[i - width - 1]!, current[i - width + 1]!, current[i + width - 1]!, current[i + width + 1]!) +
            diagonal,
        );
      }
    }
    current = next;
  }
  return { seconds: current, width, height, west, north, cellLon, cellLat };
}
