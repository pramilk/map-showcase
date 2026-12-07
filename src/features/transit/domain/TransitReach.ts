// How long it takes to reach every hexagon of the region from one place: the arrival at each stop from the scan, plus
// the walk from that stop to the hexagon, or the walk all the way from the start where that is quicker.
//
// The walks come from the street network when the walking data is there (walkData.ts), so a hexagon is only reached
// where someone can actually walk; without it they are straight lines made longer.
//
// The map can also be turned round: where can you start from to be at a place by a time. That runs the scan backwards
// (ReverseConnectionScan.ts), and the walk at each end the other way, which on foot takes as long.
//
// The walks from each stop to the hexagons around it were worked out up to 15 minutes. For a longer last walk, the
// walk goes on from hexagon to hexagon, through the hexagons the streets reach, so it never crosses open water.
//
// The "typical" time is the median over several departures across a window, as transport planners measure access,
// because the time from one minute can be lucky or unlucky: leave at 8:01 and the bus may have just gone.

import { ConnectionScan, UNREACHED, Via } from './ConnectionScan';
import { HexGrid, hexKey, hexOfKey } from './hexGrid';
import { ReverseConnectionScan, TOO_LATE } from './ReverseConnectionScan';
import { paced, type TransitNetwork } from './TransitNetwork';
import { type Walked, within } from './walkData';
import { MAX_END_WALK_SECONDS, walkableMetres, walkSeconds } from './walking';

/** Centre to corner: hexagons 400 m across the flats, about 0.14 km² each. */
export const HEX_SIZE = 230;
/** The departures sampled across a typical window, every two minutes. */
export const SAMPLE_STEP_SECONDS = 120;

export interface ReachQuery {
  /** Seconds after midnight: when to leave, or with `arrive`, when to be there by. */
  time: number;
  /**
   * The map of where you can start from to be at the place by `time`, rather than where you can get to from it by
   * leaving then. The window of a typical time then runs back from `time`.
   */
  arrive?: boolean;
  /** 0 for the exact time; otherwise the width of the window sampled, in minutes. */
  windowMinutes: number;
  maxMinutes: number;
  /**
   * The longest walk to the first stop and from the last, at the network's pace; walking the whole way is not limited
   * by it. Where left out, as far as the walks from the stops were built: 15 minutes at the usual pace.
   */
  maxWalkSeconds?: number;
}

/** What a walk from the start reaches: stops by index, and hexagons by hexKey. */
export interface Access {
  stops: Walked;
  hexes: Map<number, number>;
}

export interface ReachedHexes {
  /** Axial coordinates and times, one entry per hexagon reached within the limit. */
  q: Int32Array;
  r: Int32Array;
  /** Seconds: the median (or the exact time), and the quickest and slowest of the samples. */
  typical: Uint16Array;
  best: Uint16Array;
  worst: Uint16Array;
  /** The routes ridden at the typical time, as route numbers joined by ">", in the order ridden; empty on foot. */
  via: string[];
  /** The time the typical sample leaves at, or with `arrive` must be there by, in seconds after midnight. */
  sampleTime: Uint32Array;
  samples: number;
}

export class TransitReach {
  readonly grid: HexGrid;
  readonly #scan: ConnectionScan;
  /** Made the first time a map of arrivals is asked for. */
  #reverse: ReverseConnectionScan | null = null;
  readonly #hexQ: Int32Array;
  readonly #hexR: Int32Array;
  readonly #index = new Map<number, number>();
  /** Stop s reaches hexagon linkHex[i] in linkTime[i] seconds, for i in linkStart[s] .. linkStart[s + 1]. */
  readonly #linkStart: Uint32Array;
  readonly #linkHex: Uint32Array;
  readonly #linkTime: Uint16Array;
  /** The six neighbours of each hexagon, by number, or -1: made the first time a last walk goes past the links. */
  #neighbours: Int32Array | null = null;

  constructor(readonly network: TransitNetwork) {
    const { walk } = network;
    this.grid = new HexGrid(network.plane, walk?.hexSize ?? HEX_SIZE);
    this.#scan = new ConnectionScan(network);
    if (walk) {
      this.#hexQ = walk.hexQ;
      this.#hexR = walk.hexR;
      this.#linkStart = walk.hexStart;
      this.#linkHex = walk.hexOf;
      this.#linkTime = paced(walk.hexTime, network.pace);
    } else {
      const straight = straightLinks(network, this.grid);
      this.#hexQ = straight.hexQ;
      this.#hexR = straight.hexR;
      this.#linkStart = straight.start;
      this.#linkHex = straight.hex;
      this.#linkTime = paced(straight.time, network.pace);
    }
    for (let h = 0; h < this.#hexQ.length; h++) this.#index.set(hexKey(this.#hexQ[h]!, this.#hexR[h]!), h);
  }

  get hexCount(): number {
    return this.#hexQ.length;
  }

  /**
   * The stops and hexagons within a straight walk of a place, for when no walk along the streets can be had.
   * `maxSeconds` is at the usual pace.
   */
  straightAccess(place: { lat: number; lon: number }, maxSeconds = MAX_END_WALK_SECONDS): Access {
    const { plane } = this.network;
    const x = plane.x(place.lon);
    const y = plane.y(place.lat);
    const radius = walkableMetres(maxSeconds);
    const span = Math.ceil(radius / this.grid.spacing) + 1;
    const home = this.grid.at(x, y);
    const hexes = new Map<number, number>();
    for (let dr = -span; dr <= span; dr++) {
      for (let dq = -span; dq <= span; dq++) {
        const q = home.q + dq;
        const r = home.r + dr;
        const metres = Math.hypot(this.grid.centreX(q, r) - x, this.grid.centreY(r) - y);
        if (metres <= radius) hexes.set(hexKey(q, r), this.network.paced(walkSeconds(metres)));
      }
    }
    return { stops: this.network.straightWalk(place, maxSeconds), hexes };
  }

  reach(
    { time, arrive = false, windowMinutes, maxMinutes, maxWalkSeconds }: ReachQuery,
    access: Access,
    signal?: AbortSignal,
  ): ReachedHexes {
    const limit = maxMinutes * 60;
    const samples = windowMinutes > 0 ? Math.max(1, Math.floor((windowMinutes * 60) / SAMPLE_STEP_SECONDS)) : 1;
    const hexes = this.hexCount;
    const stops = this.network.stopX.length;
    const linkStart = this.#linkStart;
    const linkHex = this.#linkHex;
    const linkTime = this.#linkTime;
    // Where no longest walk is given, the walks go as far as they were built.
    const linkLimit = this.network.paced(MAX_END_WALK_SECONDS);
    const maxWalk = maxWalkSeconds ?? linkLimit;
    const firstStops = within(access.stops, maxWalk);
    const forward = this.#scan;
    if (arrive) this.#reverse ??= new ReverseConnectionScan(this.network);
    const backward = arrive ? this.#reverse : null;

    // Hexagons walked to from the start, including any no stop reaches: their time is the same for every sample.
    const walkedTo = new Uint16Array(hexes).fill(0xffff);
    const walkOnly: [number, number][] = [];
    for (const [key, seconds] of access.hexes) {
      const h = this.#index.get(key);
      if (h !== undefined) walkedTo[h] = Math.min(walkedTo[h]!, seconds);
      else if (seconds <= limit) walkOnly.push([key, seconds]);
    }

    const times = new Uint16Array(samples * hexes);
    /** For each sample and hexagon, the routes ridden to get there, as an index into `chains`; 0 on foot. */
    const ways = new Uint32Array(samples * hexes);
    const chains = [''];
    const chainIndex = new Map<string, number>([['', 0]]);
    const chainOf = new Int32Array(stops);
    const best = new Uint32Array(hexes);
    const bestStop = new Int32Array(hexes);
    /** The seconds of the last walk to each hexagon, to keep it within the longest walk as it goes on. */
    const bestWalk = new Uint32Array(hexes);
    const walkOn = maxWalk > linkLimit;
    const sampleAt = (k: number) => (arrive ? time - k * SAMPLE_STEP_SECONDS : time + k * SAMPLE_STEP_SECONDS);
    for (let k = 0; k < samples; k++) {
      signal?.throwIfAborted();
      const start = sampleAt(k);
      if (backward) backward.scan(firstStops, start, start - limit);
      else forward.scan(firstStops, start, start + limit);
      best.fill(UNREACHED);
      chainOf.fill(-1);
      // Each stop reached passes its time on to the hexagons around it: the seconds from the start to the stop, or
      // from leaving the stop to the end.
      for (let s = 0; s < stops; s++) {
        let spent: number;
        if (backward) {
          const latest = backward.departure[s]!;
          if (latest === TOO_LATE) continue;
          spent = start - latest;
        } else {
          const at = forward.arrival[s]!;
          if (at === UNREACHED) continue;
          spent = at - start;
        }
        if (spent > limit) continue;
        for (let i = linkStart[s]!; i < linkStart[s + 1]!; i++) {
          const walk = linkTime[i]!;
          if (walk > maxWalk) continue;
          const total = spent + walk;
          const h = linkHex[i]!;
          if (total < best[h]!) {
            best[h] = total;
            bestStop[h] = s;
            bestWalk[h] = walk;
          }
        }
      }
      if (walkOn) this.#walkOn(best, bestStop, bestWalk, limit, maxWalk);
      const row = k * hexes;
      for (let h = 0; h < hexes; h++) {
        const ride = best[h] === UNREACHED ? 0xffff : Math.min(0xffff, best[h]!);
        const walked = walkedTo[h]!;
        times[row + h] = Math.min(ride, walked);
        ways[row + h] =
          ride < walked
            ? backward
              ? this.#chainOn(backward, bestStop[h]!, chainOf, chains, chainIndex)
              : this.#chain(bestStop[h]!, chainOf, chains, chainIndex)
            : 0;
      }
    }

    // The median of each hexagon's samples, with its quickest and slowest, and the way the median sample went.
    const q: number[] = [];
    const r: number[] = [];
    const typical: number[] = [];
    const quickest: number[] = [];
    const slowest: number[] = [];
    const via: string[] = [];
    const sampleTime: number[] = [];
    const order = Array.from({ length: samples }, (_, k) => k);
    for (let h = 0; h < hexes; h++) {
      order.sort((a, b) => times[a * hexes + h]! - times[b * hexes + h]!);
      const middle = order[Math.floor((samples - 1) / 2)]!;
      const time = times[middle * hexes + h]!;
      if (time > limit) continue;
      q.push(this.#hexQ[h]!);
      r.push(this.#hexR[h]!);
      typical.push(time);
      quickest.push(times[order[0]! * hexes + h]!);
      slowest.push(times[order[samples - 1]! * hexes + h]!);
      via.push(chains[ways[middle * hexes + h]!] ?? '');
      sampleTime.push(sampleAt(middle));
    }
    for (const [key, seconds] of walkOnly) {
      const hex = hexOfKey(key);
      q.push(hex.q);
      r.push(hex.r);
      typical.push(seconds);
      quickest.push(seconds);
      slowest.push(seconds);
      via.push('');
      sampleTime.push(time);
    }
    return {
      q: Int32Array.from(q),
      r: Int32Array.from(r),
      typical: Uint16Array.from(typical),
      best: Uint16Array.from(quickest),
      worst: Uint16Array.from(slowest),
      via,
      sampleTime: Uint32Array.from(sampleTime),
      samples,
    };
  }

  /**
   * The routes ridden on from a stop to the end in the last backward scan, as for #chain, by following the way on to
   * the end.
   */
  #chainOn(
    scan: ReverseConnectionScan,
    stop: number,
    chainOf: Int32Array,
    chains: string[],
    chainIndex: Map<string, number>,
  ): number {
    const known = chainOf[stop]!;
    if (known >= 0) return known;
    const { network } = this;
    let found = 0;
    const via = scan.via[stop];
    if (via === Via.Walk) found = this.#chainOn(scan, scan.walkedTo[stop]!, chainOf, chains, chainIndex);
    else if (via === Via.Ride) {
      const board = scan.boardedAt[stop]!;
      const after = this.#chainOn(scan, network.to[scan.alightedAt[stop]!]!, chainOf, chains, chainIndex);
      const route = network.day.tripRoute[network.tripOf(network.run[board]!)]!;
      const text = after ? `${route}>${chains[after]}` : String(route);
      found = chainIndex.get(text) ?? chains.length;
      if (found === chains.length) {
        chains.push(text);
        chainIndex.set(text, found);
      }
    }
    chainOf[stop] = found;
    return found;
  }

  /**
   * Walks on from every hexagon reached to its neighbours, while the time stays within `limit` and the last walk within
   * `maxWalk`, keeping the stop each walk began at. Every step takes as long, so the hexagons are taken in order of
   * time by merging those reached from stops, sorted, with a queue of those walked on to, which comes out in order.
   */
  #walkOn(best: Uint32Array, bestStop: Int32Array, bestWalk: Uint32Array, limit: number, maxWalk: number): void {
    const neighbours = this.#neighbourTable();
    const step = this.network.paced(walkSeconds(this.grid.spacing));
    const sources: number[] = [];
    for (let h = 0; h < best.length; h++) if (best[h] !== UNREACHED) sources.push(h);
    sources.sort((a, b) => best[a]! - best[b]!);
    const sourceTime = sources.map((h) => best[h]!);
    const queue: number[] = [];
    const queueTime: number[] = [];
    const done = new Uint8Array(best.length);
    let si = 0;
    let qi = 0;
    while (si < sources.length || qi < queue.length) {
      const fromSources = qi >= queue.length || (si < sources.length && sourceTime[si]! <= queueTime[qi]!);
      const h = fromSources ? sources[si]! : queue[qi]!;
      const time = fromSources ? sourceTime[si++]! : queueTime[qi++]!;
      if (done[h] || time !== best[h]) continue;
      done[h] = 1;
      const next = time + step;
      const walked = bestWalk[h]! + step;
      if (next > limit || walked > maxWalk) continue;
      for (let i = h * 6; i < h * 6 + 6; i++) {
        const n = neighbours[i]!;
        if (n < 0 || next >= best[n]!) continue;
        best[n] = next;
        bestStop[n] = bestStop[h]!;
        bestWalk[n] = walked;
        queue.push(n);
        queueTime.push(next);
      }
    }
  }

  #neighbourTable(): Int32Array {
    if (!this.#neighbours) {
      const table = new Int32Array(this.hexCount * 6).fill(-1);
      const steps = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, -1],
        [-1, 1],
      ] as const;
      for (let h = 0; h < this.hexCount; h++) {
        steps.forEach(([dq, dr], i) => {
          table[h * 6 + i] = this.#index.get(hexKey(this.#hexQ[h]! + dq, this.#hexR[h]! + dr)) ?? -1;
        });
      }
      this.#neighbours = table;
    }
    return this.#neighbours;
  }

  /**
   * The routes ridden to reach a stop in the last scan, as route numbers joined by ">", such as "12>40", as an index
   * into `chains`: worked out
   * once per stop and scan, by following the way back to the start.
   */
  #chain(stop: number, chainOf: Int32Array, chains: string[], chainIndex: Map<string, number>): number {
    const known = chainOf[stop]!;
    if (known >= 0) return known;
    const scan = this.#scan;
    const { network } = this;
    let found = 0;
    const via = scan.via[stop];
    if (via === Via.Walk) found = this.#chain(scan.walkedFrom[stop]!, chainOf, chains, chainIndex);
    else if (via === Via.Ride) {
      const board = scan.boardedAt[stop]!;
      const before = this.#chain(network.from[board]!, chainOf, chains, chainIndex);
      const { day } = network;
      const route = day.tripRoute[network.tripOf(network.run[board]!)]!;
      const text = before ? `${chains[before]}>${route}` : String(route);
      found = chainIndex.get(text) ?? chains.length;
      if (found === chains.length) {
        chains.push(text);
        chainIndex.set(text, found);
      }
    }
    chainOf[stop] = found;
    return found;
  }
}

/** Every hexagon within a straight walk of some stop, and each stop's hexagons with the time to walk there. */
function straightLinks(network: TransitNetwork, grid: HexGrid) {
  const radius = walkableMetres(MAX_END_WALK_SECONDS);
  const span = Math.ceil(radius / grid.spacing) + 1;
  const index = new Map<number, number>();
  const hexQ: number[] = [];
  const hexR: number[] = [];
  const { stopX, stopY } = network;
  const start = new Uint32Array(stopX.length + 1);
  const hex: number[] = [];
  const time: number[] = [];
  for (let s = 0; s < stopX.length; s++) {
    start[s] = hex.length;
    const x = stopX[s]!;
    const y = stopY[s]!;
    const home = grid.at(x, y);
    for (let dr = -span; dr <= span; dr++) {
      for (let dq = -span; dq <= span; dq++) {
        const q = home.q + dq;
        const r = home.r + dr;
        const metres = Math.hypot(grid.centreX(q, r) - x, grid.centreY(r) - y);
        if (metres > radius) continue;
        const key = hexKey(q, r);
        let h = index.get(key);
        if (h === undefined) {
          h = hexQ.length;
          index.set(key, h);
          hexQ.push(q);
          hexR.push(r);
        }
        hex.push(h);
        time.push(walkSeconds(metres));
      }
    }
  }
  start[stopX.length] = hex.length;
  return {
    hexQ: Int32Array.from(hexQ),
    hexR: Int32Array.from(hexR),
    start,
    hex: Uint32Array.from(hex),
    time: Uint16Array.from(time),
  };
}
