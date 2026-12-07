// The Connection Scan Algorithm run backwards, for "arrive by": one pass over the day's connections from the last to
// arrive to the first finds, for every stop, the latest time you can be there and still reach the end in time. A
// connection can be taken if you stay on its vehicle to a later stop that gets there, or if it arrives at its stop in
// time for what leaves from there; taking it may make the time at its first stop later, and so at the stops a short
// walk before it.
//
// It mirrors ConnectionScan: the same change time, the same boarding penalty (here, each vehicle boarded makes the
// time count as that much earlier), and walks only next to a ride. Walks between stops are taken as the same both
// ways, which on foot they nearly are.

import { Via } from './ConnectionScan';
import type { TransitNetwork } from './TransitNetwork';
import type { Walked } from './walkData';
import { CHANGE_SECONDS } from './walking';

/** The time at a stop from which the end cannot be reached in time. */
export const TOO_LATE = -0x80000000;

/** Latest departures to one place by one time. The arrays are reused by the next scan. */
export class ReverseConnectionScan {
  /**
   * The latest time to be at each stop, in seconds after midnight, or TOO_LATE. Via.Start, here, is a stop the end is
   * walked to from.
   */
  readonly departure: Int32Array;
  /** The departure less the penalties of the vehicles boarded after it: what the search makes largest. */
  readonly #cost: Int32Array;
  readonly via: Uint8Array;
  /** For a stop left by riding: the connections where the ride begins and ends. */
  readonly boardedAt: Int32Array;
  readonly alightedAt: Int32Array;
  /** For a stop left on foot: the stop walked to (-1 for the end), and the seconds walked. */
  readonly walkedTo: Int32Array;
  readonly walkSeconds: Uint32Array;
  /** The connection where each run was last got off in this scan, or -1, and the penalties carried on board. */
  readonly #runAlighted: Int32Array;
  readonly #runPenalty: Int32Array;

  constructor(readonly network: TransitNetwork) {
    const stops = network.stopX.length;
    this.departure = new Int32Array(stops);
    this.#cost = new Int32Array(stops);
    this.via = new Uint8Array(stops);
    this.boardedAt = new Int32Array(stops);
    this.alightedAt = new Int32Array(stops);
    this.walkedTo = new Int32Array(stops);
    this.walkSeconds = new Uint32Array(stops);
    this.#runAlighted = new Int32Array(network.runs);
    this.#runPenalty = new Int32Array(network.runs);
  }

  /**
   * Scans back from the stops walked from at the end (`egress`), arriving by `arriveBy` (seconds after midnight), as
   * far back as `since`. With a `boardingPenalty`, in seconds, fewer vehicles are preferred to leaving only a little
   * later.
   */
  scan(egress: Walked, arriveBy: number, since: number, boardingPenalty = 0): void {
    const { network, departure, via, boardedAt, alightedAt, walkedTo, walkSeconds } = this;
    const cost = this.#cost;
    const runAlighted = this.#runAlighted;
    const runPenalty = this.#runPenalty;
    departure.fill(TOO_LATE);
    cost.fill(TOO_LATE);
    via.fill(Via.None);
    runAlighted.fill(-1);

    for (let i = 0; i < egress.index.length; i++) {
      const stop = egress.index[i]!;
      const seconds = egress.seconds[i]!;
      if (arriveBy - seconds > departure[stop]!) {
        departure[stop] = arriveBy - seconds;
        cost[stop] = arriveBy - seconds;
        via[stop] = Via.Start;
        walkedTo[stop] = -1;
        walkSeconds[stop] = seconds;
      }
    }

    const { departure: leaves, arrival, from, to, run, walkStart, walkTo, walkTime, byArrival } = network;
    for (let k = network.arrivingBy(arriveBy) - 1; k >= 0; k--) {
      const c = byArrival[k]!;
      if (leaves[c]! < since) {
        // Connections come in order of arrival, not departure: a long one may leave early and still arrive late.
        if (arrival[c]! < since) break;
        continue;
      }
      const r = run[c]!;
      let alighted = runAlighted[r]!;
      if (alighted < 0) {
        const stop = to[c]!;
        const latest = departure[stop]!;
        if (latest === TOO_LATE) continue;
        // Changing to another vehicle at the same stop takes time; walking on needs no more.
        const ready = via[stop] === Via.Ride ? latest - CHANGE_SECONDS : latest;
        if (arrival[c]! > ready) continue;
        alighted = c;
        runAlighted[r] = c;
        runPenalty[r] = latest - cost[stop]! + boardingPenalty;
      }
      const stop = from[c]!;
      const time = leaves[c]!;
      const total = time - runPenalty[r]!;
      if (total <= cost[stop]!) continue;
      departure[stop] = time;
      cost[stop] = total;
      via[stop] = Via.Ride;
      boardedAt[stop] = c;
      alightedAt[stop] = alighted;
      for (let w = walkStart[stop]!; w < walkStart[stop + 1]!; w++) {
        const other = walkTo[w]!;
        const walked = walkTime[w]!;
        if (total - walked > cost[other]!) {
          departure[other] = time - walked;
          cost[other] = total - walked;
          via[other] = Via.Walk;
          walkedTo[other] = stop;
          walkSeconds[other] = walked;
        }
      }
    }
  }

  /** What the search made largest at a stop: the departure less any penalties. */
  costAt(stop: number): number {
    return this.#cost[stop]!;
  }
}
