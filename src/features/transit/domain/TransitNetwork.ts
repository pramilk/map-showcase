// A day's timetable made ready to search: every hop of every trip, from one stop to the next, sorted by when it
// leaves (the "connections" of the Connection Scan Algorithm), and the walks between stops close enough to change.

import { stopCount, type TransitDay, tripCount } from './transitDay';
import type { WalkData, Walked } from './walkData';
import { LocalPlane, MAX_CHANGE_WALK_SECONDS, PointGrid, walkableMetres, walkSeconds } from './walking';

const DAY = 86_400;

export class TransitNetwork {
  readonly plane: LocalPlane;
  readonly stopX: Float64Array;
  readonly stopY: Float64Array;
  readonly stops: PointGrid;
  /** Connections, in the order they leave. */
  readonly departure: Uint32Array;
  readonly arrival: Uint32Array;
  readonly from: Uint32Array;
  readonly to: Uint32Array;
  /**
   * The run each connection belongs to. A trip that runs past midnight also runs, for the search, the same hours the
   * morning before (as "run trip + trips"), so a search at 00:30 finds the buses still out from the night before.
   */
  readonly run: Uint32Array;
  /** The stop's place in its trip's pattern, to find the trip's times again for a journey. */
  readonly position: Uint16Array;
  /** Stop s can walk to walkTo[walkStart[s] .. walkStart[s + 1]), taking walkTime seconds. */
  readonly walkStart: Uint32Array;
  readonly walkTo: Uint32Array;
  readonly walkTime: Uint16Array;
  #byArrival: Uint32Array | null = null;

  /**
   * With `walk`, changes between stops are the walks along the streets worked out when the timetables were built;
   * without, they are straight lines made longer.
   */
  constructor(
    readonly day: TransitDay,
    readonly walk: WalkData | null = null,
    /**
     * How much longer every walk takes than at the usual pace, for someone who walks slower or faster. The walks
     * reach as far as at the usual pace; only their times change.
     */
    readonly pace = 1,
  ) {
    const placed = placeStops(day, walk?.centreLat);
    this.plane = placed.plane;
    this.stopX = placed.stopX;
    this.stopY = placed.stopY;
    this.stops = placed.stops;

    const built = buildConnections(day);
    this.departure = built.departure;
    this.arrival = built.arrival;
    this.from = built.from;
    this.to = built.to;
    this.run = built.run;
    this.position = built.position;

    const walks = walk
      ? { start: walk.changeStart, to: walk.changeTo, time: walk.changeTime }
      : straightChanges(this.stopX, this.stopY, this.stops);
    this.walkStart = walks.start;
    this.walkTo = walks.to;
    this.walkTime = paced(walks.time, pace);
  }

  /** Seconds to walk, at this network's pace, what takes `seconds` at the usual one. */
  paced(seconds: number): number {
    return Math.round(seconds * this.pace);
  }

  /** The stops within a straight walk of a place, for when no walk along the streets can be had. `maxSeconds` is at
   * the usual pace, so the walk reaches as far whatever the pace. */
  straightWalk(place: { lat: number; lon: number }, maxSeconds: number): Walked {
    const walked: Walked = { index: [], seconds: [] };
    this.stopsNear(place.lat, place.lon, maxSeconds, (stop, seconds) => {
      walked.index.push(stop);
      walked.seconds.push(seconds);
    });
    return walked;
  }

  get runs(): number {
    return 2 * tripCount(this.day);
  }

  /** The real trip of a run. */
  tripOf(run: number): number {
    const trips = tripCount(this.day);
    return run >= trips ? run - trips : run;
  }

  /** Seconds to subtract from a trip's timetable to get a run's times: a day for a run the morning before. */
  shiftOf(run: number): number {
    return run >= tripCount(this.day) ? DAY : 0;
  }

  /** The first connection leaving at or after `time`. */
  firstAfter(time: number): number {
    let low = 0;
    let high = this.departure.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if ((this.departure[middle] as number) < time) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /**
   * Connections by number in the order they arrive; on a tie, in the order they leave and then as they were built, so
   * a trip's hops of no time stay in order. Made the first time a search back from an arrival asks for it.
   */
  get byArrival(): Uint32Array {
    if (!this.#byArrival) {
      const { arrival, departure } = this;
      const order = new Uint32Array(arrival.length);
      for (let i = 0; i < order.length; i++) order[i] = i;
      order.sort((a, b) => arrival[a]! - arrival[b]! || departure[a]! - departure[b]! || a - b);
      this.#byArrival = order;
    }
    return this.#byArrival;
  }

  /** How many connections arrive at or before `time`: those at byArrival[0 .. n). */
  arrivingBy(time: number): number {
    const order = this.byArrival;
    let low = 0;
    let high = order.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if ((this.arrival[order[middle] as number] as number) <= time) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** Each stop within the longest walk of a place, with the seconds to walk there. */
  stopsNear(lat: number, lon: number, maxSeconds: number, found: (stop: number, seconds: number) => void): void {
    this.stops.near(this.plane.x(lon), this.plane.y(lat), walkableMetres(maxSeconds), (stop, metres) =>
      found(stop, this.paced(walkSeconds(metres))),
    );
  }

  stopLat(stop: number): number {
    return (this.day.stopLat[stop] as number) / 1e6;
  }
  stopLon(stop: number): number {
    return (this.day.stopLon[stop] as number) / 1e6;
  }
}

function buildConnections(day: TransitDay) {
  const trips = tripCount(day);
  // Count the hops first, so the arrays are made once.
  let hops = 0;
  let lateHops = 0;
  for (let t = 0; t < trips; t++) {
    const stops = patternLength(day, t);
    hops += stops - 1;
    const start = day.tripStart[t] as number;
    for (let i = 0; i < stops - 1; i++) if (start + timeAt(day, t, i, 1) >= DAY) lateHops++;
  }
  const total = hops + lateHops;
  const order = new Uint32Array(total);
  const departure = new Uint32Array(total);
  const arrival = new Uint32Array(total);
  const from = new Uint32Array(total);
  const to = new Uint32Array(total);
  const run = new Uint32Array(total);
  const position = new Uint16Array(total);

  let c = 0;
  const add = (t: number, i: number, shift: number, runId: number) => {
    const pattern = day.tripPattern[t] as number;
    const first = day.patternStart[pattern] as number;
    const start = (day.tripStart[t] as number) - shift;
    departure[c] = start + timeAt(day, t, i, 1);
    arrival[c] = start + timeAt(day, t, i + 1, 0);
    from[c] = day.patternStops[first + i] as number;
    to[c] = day.patternStops[first + i + 1] as number;
    run[c] = runId;
    position[c] = i;
    c++;
  };
  for (let t = 0; t < trips; t++) {
    const stops = patternLength(day, t);
    for (let i = 0; i < stops - 1; i++) add(t, i, 0, t);
  }
  for (let t = 0; t < trips; t++) {
    const stops = patternLength(day, t);
    const start = day.tripStart[t] as number;
    for (let i = 0; i < stops - 1; i++) if (start + timeAt(day, t, i, 1) >= DAY) add(t, i, DAY, t + trips);
  }

  // Sort by departure; on a tie, the earlier arrival first, which keeps a trip's zero-minute hops in order.
  for (let i = 0; i < total; i++) order[i] = i;
  order.sort(
    (a, b) => (departure[a] as number) - (departure[b] as number) || (arrival[a] as number) - (arrival[b] as number),
  );
  const pick = <T extends Uint32Array | Uint16Array>(values: T, make: (length: number) => T): T => {
    const sorted = make(total);
    for (let i = 0; i < total; i++) sorted[i] = values[order[i] as number] as number;
    return sorted;
  };
  const words = (length: number) => new Uint32Array(length);
  return {
    departure: pick(departure, words),
    arrival: pick(arrival, words),
    from: pick(from, words),
    to: pick(to, words),
    run: pick(run, words),
    position: pick(position, (length) => new Uint16Array(length)),
  };
}

function patternLength(day: TransitDay, trip: number): number {
  const pattern = day.tripPattern[trip] as number;
  return (day.patternStart[pattern + 1] as number) - (day.patternStart[pattern] as number);
}

/** A trip's arrival (0) or departure (1) at the i-th stop, in seconds from its first departure. */
export function timeAt(day: TransitDay, trip: number, i: number, which: 0 | 1): number {
  return day.times[2 * ((day.timeStart[trip] as number) + i) + which] as number;
}

/** The stops on a flat plane centred on the region, or on `centreLat` where the walking data says so. */
/** Walking times at a pace: the same array at the usual one, else a copy, each time capped as the array allows. */
export function paced(times: Uint16Array, pace: number): Uint16Array {
  if (pace === 1) return times;
  return times.map((seconds) => Math.min(0xffff, Math.round(seconds * pace)));
}

export function placeStops(day: TransitDay, centreLat?: number) {
  const stops = stopCount(day);
  let latSum = 0;
  for (let s = 0; s < stops; s++) latSum += (day.stopLat[s] as number) / 1e6;
  const plane = new LocalPlane(centreLat ?? (stops ? latSum / stops : 0));
  const stopX = new Float64Array(stops);
  const stopY = new Float64Array(stops);
  for (let s = 0; s < stops; s++) {
    stopX[s] = plane.x((day.stopLon[s] as number) / 1e6);
    stopY[s] = plane.y((day.stopLat[s] as number) / 1e6);
  }
  return { plane, stopX, stopY, stops: new PointGrid(stopX, stopY, 500) };
}

function straightChanges(stopX: Float64Array, stopY: Float64Array, grid: PointGrid) {
  const stops = stopX.length;
  const start = new Uint32Array(stops + 1);
  const to: number[] = [];
  const time: number[] = [];
  const radius = walkableMetres(MAX_CHANGE_WALK_SECONDS);
  for (let s = 0; s < stops; s++) {
    start[s] = to.length;
    grid.near(stopX[s] as number, stopY[s] as number, radius, (other, metres) => {
      if (other === s) return;
      to.push(other);
      time.push(walkSeconds(metres));
    });
  }
  start[stops] = to.length;
  return { start, to: Uint32Array.from(to), time: Uint16Array.from(time) };
}
