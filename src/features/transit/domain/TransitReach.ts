// How long it takes to reach every hexagon of the region from one place: the arrival at each stop from the scan, plus
// the walk from that stop to the hexagon, or the walk all the way from the start where that is quicker.
//
// The walks come from the street network when the walking data is there (walkData.ts), so a hexagon is only reached
// where someone can actually walk; without it they are straight lines made longer.
//
// The "typical" time is the median over several departures across a window, as transport planners measure access,
// because the time from one minute can be lucky or unlucky: leave at 8:01 and the bus may have just gone.

import { ConnectionScan, UNREACHED, Via } from './ConnectionScan';
import { HexGrid, hexKey, hexOfKey } from './hexGrid';
import { paced, type TransitNetwork } from './TransitNetwork';
import type { Walked } from './walkData';
import { MAX_END_WALK_SECONDS, walkableMetres, walkSeconds } from './walking';

/** Centre to corner: hexagons 400 m across the flats, about 0.14 km² each. */
export const HEX_SIZE = 230;
/** The departures sampled across a typical window, every two minutes. */
export const SAMPLE_STEP_SECONDS = 120;

export interface ReachQuery {
  /** Seconds after midnight. */
  leave: number;
  /** 0 for the exact time; otherwise the width of the window sampled, in minutes. */
  windowMinutes: number;
  maxMinutes: number;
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
  /** The routes ridden at the typical time, as route numbers joined by ">"; empty on foot. */
  via: string[];
  samples: number;
}

export class TransitReach {
  readonly grid: HexGrid;
  readonly #scan: ConnectionScan;
  readonly #hexQ: Int32Array;
  readonly #hexR: Int32Array;
  readonly #index = new Map<number, number>();
  /** Stop s reaches hexagon linkHex[i] in linkTime[i] seconds, for i in linkStart[s] .. linkStart[s + 1]. */
  readonly #linkStart: Uint32Array;
  readonly #linkHex: Uint32Array;
  readonly #linkTime: Uint16Array;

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

  /** The stops and hexagons within a straight walk of a place, for when no walk along the streets can be had. */
  straightAccess(place: { lat: number; lon: number }): Access {
    const { plane } = this.network;
    const x = plane.x(place.lon);
    const y = plane.y(place.lat);
    const radius = walkableMetres(MAX_END_WALK_SECONDS);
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
    return { stops: this.network.straightWalk(place, MAX_END_WALK_SECONDS), hexes };
  }

  reach({ leave, windowMinutes, maxMinutes }: ReachQuery, access: Access, signal?: AbortSignal): ReachedHexes {
    const limit = maxMinutes * 60;
    const samples = windowMinutes > 0 ? Math.max(1, Math.floor((windowMinutes * 60) / SAMPLE_STEP_SECONDS)) : 1;
    const hexes = this.hexCount;
    const scan = this.#scan;
    const { arrival } = scan;
    const stops = this.network.stopX.length;
    const linkStart = this.#linkStart;
    const linkHex = this.#linkHex;
    const linkTime = this.#linkTime;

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
    for (let k = 0; k < samples; k++) {
      signal?.throwIfAborted();
      const start = leave + k * SAMPLE_STEP_SECONDS;
      scan.scan(access.stops, start, start + limit);
      best.fill(UNREACHED);
      chainOf.fill(-1);
      // Each stop reached passes its time on to the hexagons around it.
      for (let s = 0; s < stops; s++) {
        const at = arrival[s]!;
        if (at === UNREACHED || at - start > limit) continue;
        for (let i = linkStart[s]!; i < linkStart[s + 1]!; i++) {
          const time = at + linkTime[i]!;
          const h = linkHex[i]!;
          if (time < best[h]!) {
            best[h] = time;
            bestStop[h] = s;
          }
        }
      }
      const row = k * hexes;
      for (let h = 0; h < hexes; h++) {
        const ride = best[h] === UNREACHED ? 0xffff : Math.min(0xffff, best[h]! - start);
        const walked = walkedTo[h]!;
        times[row + h] = Math.min(ride, walked);
        ways[row + h] = ride < walked ? this.#chain(bestStop[h]!, chainOf, chains, chainIndex) : 0;
      }
    }

    // The median of each hexagon's samples, with its quickest and slowest, and the way the median sample went.
    const q: number[] = [];
    const r: number[] = [];
    const typical: number[] = [];
    const quickest: number[] = [];
    const slowest: number[] = [];
    const via: string[] = [];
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
    }
    for (const [key, seconds] of walkOnly) {
      const hex = hexOfKey(key);
      q.push(hex.q);
      r.push(hex.r);
      typical.push(seconds);
      quickest.push(seconds);
      slowest.push(seconds);
      via.push('');
    }
    return {
      q: Int32Array.from(q),
      r: Int32Array.from(r),
      typical: Uint16Array.from(typical),
      best: Uint16Array.from(quickest),
      worst: Uint16Array.from(slowest),
      via,
      samples,
    };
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
