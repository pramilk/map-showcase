// The Connection Scan Algorithm (Dibbelt, Pajor, Strasser, Wagner, 2013): one pass over the day's connections in the
// order they leave finds the earliest arrival at every stop. A connection can be taken if you are already on its
// vehicle, or are at its stop in time to board; taking it may improve the time at the next stop, and from there the
// stops a short walk away. It is simple, has no queue, and reads memory in order, so it is very fast.
//
// For journeys, each boarding can be charged a penalty, so that a second vehicle is only taken when it saves more than
// that: otherwise the earliest arrival happily rides a bus two blocks to catch the same train.

import type { TransitNetwork } from './TransitNetwork';
import type { Walked } from './walkData';
import { CHANGE_SECONDS } from './walking';

export const UNREACHED = 0xffffffff;

/** How a stop was reached: by riding (board and alight connections) or by walking from another stop. */
export const Via = { None: 0, Start: 1, Ride: 2, Walk: 3 } as const;

export interface Place {
  lat: number;
  lon: number;
}

/** Earliest arrivals from one place and time. The arrays are reused by the next scan. */
export class ConnectionScan {
  /** When each stop is reached, in seconds after midnight, or UNREACHED. */
  readonly arrival: Uint32Array;
  /** The arrival plus the penalties of the vehicles boarded on the way: what the search makes smallest. */
  readonly #cost: Uint32Array;
  readonly via: Uint8Array;
  /** For a stop reached by riding: the connections where the ride began and ended. */
  readonly boardedAt: Int32Array;
  readonly alightedAt: Int32Array;
  /** For a stop reached by walking: the stop walked from. For the first stops: the seconds walked from the start. */
  readonly walkedFrom: Int32Array;
  /** The connection where each run was first boarded in this scan, or -1, and the penalties carried on board. */
  readonly #runBoarded: Int32Array;
  readonly #runPenalty: Uint32Array;

  constructor(readonly network: TransitNetwork) {
    const stops = network.stopX.length;
    this.arrival = new Uint32Array(stops);
    this.#cost = new Uint32Array(stops);
    this.via = new Uint8Array(stops);
    this.boardedAt = new Int32Array(stops);
    this.alightedAt = new Int32Array(stops);
    this.walkedFrom = new Int32Array(stops);
    this.#runBoarded = new Int32Array(network.runs);
    this.#runPenalty = new Uint32Array(network.runs);
  }

  /**
   * Scans from the stops walked to at the start (`access`), leaving at `leave` (seconds after midnight), as far as
   * `until`. With a `boardingPenalty`,
   * in seconds, fewer vehicles are preferred to an arrival that is only a little earlier.
   */
  scan(access: Walked, leave: number, until: number, boardingPenalty = 0): void {
    const { network, arrival, via, boardedAt, alightedAt, walkedFrom } = this;
    const cost = this.#cost;
    const runBoarded = this.#runBoarded;
    const runPenalty = this.#runPenalty;
    arrival.fill(UNREACHED);
    cost.fill(UNREACHED);
    via.fill(Via.None);
    runBoarded.fill(-1);

    for (let i = 0; i < access.index.length; i++) {
      const stop = access.index[i]!;
      const seconds = access.seconds[i]!;
      if (leave + seconds < arrival[stop]!) {
        arrival[stop] = leave + seconds;
        cost[stop] = leave + seconds;
        via[stop] = Via.Start;
        walkedFrom[stop] = seconds;
      }
    }

    const { departure, arrival: reaches, from, to, run, walkStart, walkTo, walkTime } = network;
    const end = network.firstAfter(until + 1);
    for (let c = network.firstAfter(leave); c < end; c++) {
      const r = run[c]!;
      let boarded = runBoarded[r]!;
      if (boarded < 0) {
        const stop = from[c]!;
        const at = arrival[stop]!;
        if (at === UNREACHED) continue;
        // Changing from another vehicle at the same stop takes time; arriving on foot needs no more.
        const ready = via[stop] === Via.Ride ? at + CHANGE_SECONDS : at;
        if (ready > departure[c]!) continue;
        boarded = c;
        runBoarded[r] = c;
        runPenalty[r] = cost[stop]! - at + boardingPenalty;
      }
      const next = to[c]!;
      const time = reaches[c]!;
      const total = time + runPenalty[r]!;
      if (total >= cost[next]!) continue;
      arrival[next] = time;
      cost[next] = total;
      via[next] = Via.Ride;
      boardedAt[next] = boarded;
      alightedAt[next] = c;
      for (let w = walkStart[next]!; w < walkStart[next + 1]!; w++) {
        const other = walkTo[w]!;
        const walked = walkTime[w]!;
        if (total + walked < cost[other]!) {
          arrival[other] = time + walked;
          cost[other] = total + walked;
          via[other] = Via.Walk;
          walkedFrom[other] = next;
        }
      }
    }
  }

  /** What the search made smallest at a stop: the arrival plus any penalties. */
  costAt(stop: number): number {
    return this.#cost[stop]!;
  }
}
