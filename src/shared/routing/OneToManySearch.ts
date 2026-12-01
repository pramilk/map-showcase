import { carProfile } from './carProfile';
import type { GraphTile } from './GraphTile';
import {
  COORD_SCALE,
  EDGE_MOTORWAY,
  EDGE_RESTRICTED,
  edgeKey,
  nodeKeyIndex,
  nodeKeyTile,
  tileKeyX,
  tileKeyY,
} from './graphFormat';
import { MinHeap } from './MinHeap';
import { remainingSeconds } from './remainingSeconds';
import type { SearchBounds } from './SearchBounds';
import type { RoadPoint } from './snapToRoad';
import type { TileProvider } from './TileProvider';
import type { TravelProfile } from './TravelProfile';
import type { Arrivals } from './tracePath';
import { WALK_METRES_PER_SECOND } from './walkProfile';

export interface Travel {
  seconds: number;
  metres: number;
}

export interface SearchOptions {
  /**
   * The single destination: search toward it (A*) instead of evenly in all directions (Dijkstra). The route found is
   * the same, for less of the road graph.
   */
  toward?: { lat: number; lon: number };
  /** How the traveller moves; a car when left out. */
  profile?: TravelProfile;
  /**
   * Called for each road followed, with the time at each end (the far one may be past the limit). With this the search
   * covers everything within maxSeconds, whether or not there are targets.
   */
  onEdge?: (
    fromLon: number,
    fromLat: number,
    toLon: number,
    toLat: number,
    fromSeconds: number,
    toSeconds: number,
  ) => void;
  /** Keep what tracePath needs to recover the routes. */
  paths?: boolean;
  /** Targets further than this are reported unreachable. It also bounds the work. */
  maxSeconds: number;
  /** Roads outside this box are not followed, which bounds the work when a target cannot be reached. */
  bounds?: SearchBounds;
  signal?: AbortSignal;
}

export interface SearchOutcome {
  /** One entry per target, in order; null if it cannot be reached. */
  travel: (Travel | null)[];
  nodesSettled: number;
  /** Present when `paths` was asked for. */
  arrivals?: Arrivals;
}

// The stretch between a requested point and its road node is covered on foot.
const NODES_BETWEEN_ABORT_CHECKS = 4096;

/**
 * Dijkstra from one road point that stops as soon as every target is settled.
 * A junction with a banned turn is expanded once for each road arriving at it, because the fastest way in may be one
 * that cannot continue where the route needs to go. A route that must loop back through ordinary road already
 * covered in order to make a turn is still not found.
 */
export class OneToManySearch {
  readonly #tiles: TileProvider;

  constructor(tiles: TileProvider) {
    this.#tiles = tiles;
  }

  async run(source: RoadPoint, targets: readonly RoadPoint[], options: SearchOptions): Promise<SearchOutcome> {
    const { maxSeconds, bounds, signal, profile = carProfile, toward, onEdge } = options;
    const estimate = toward && remainingSeconds(toward, profile.maxMetresPerSecond);
    const arrivals = options.paths ? new Map<number, Float64Array>() : undefined;
    /** For a road leaving a junction with a banned turn: the road it was reached from. */
    const through = new Map<number, number>();
    /** Arrivals already expanded at such junctions. */
    const expanded = new Set<number>();
    let arrivedBy: Float64Array | undefined;
    signal?.throwIfAborted();
    const travel: (Travel | null)[] = targets.map(() => null);
    const waiting = new Map<number, number[]>();
    targets.forEach((target, index) => {
      waiting.set(target.node, [...(waiting.get(target.node) ?? []), index]);
    });

    const settled = new Map<number, Uint8Array>();
    const heap = new MinHeap();
    const first = source.offsetM / WALK_METRES_PER_SECOND;
    heap.push(first, source.node, source.offsetM, -1, false, -1, first);
    let nodesSettled = 0;
    // Consecutive pops are usually in the same tile, so skip both lookups then.
    let tileKey = -1;
    let tile: GraphTile | undefined;
    let done: Uint8Array = new Uint8Array(0);

    while (onEdge || waiting.size > 0) {
      const at = heap.pop();
      if (!at || at.seconds > maxSeconds) break;
      const nextKey = nodeKeyTile(at.node);
      if (nextKey !== tileKey) {
        // Await only uncached tiles: a microtask per node would cost more than the search.
        const found = this.#tiles.get(tileKeyX(nextKey), tileKeyY(nextKey));
        // Having had to wait once, ask for what lies around while waiting.
        if (found instanceof Promise) this.#tiles.prefetch?.(tileKeyX(nextKey), tileKeyY(nextKey));
        tile = found instanceof Promise ? await found : found;
        signal?.throwIfAborted();
        tileKey = nextKey;
        let flags = settled.get(tileKey);
        if (!flags) {
          flags = new Uint8Array(tile.n);
          settled.set(tileKey, flags);
        }
        done = flags;
        if (arrivals) {
          arrivedBy = arrivals.get(tileKey) ?? new Float64Array(tile.n).fill(-1);
          arrivals.set(tileKey, arrivedBy);
        }
      }
      const i = nodeKeyIndex(at.node);
      if (!tile || i >= tile.n) continue;
      const junction = hasBannedTurn(tile, i);
      if (junction) {
        if (expanded.has(at.edge)) continue;
        expanded.add(at.edge);
      } else if (done[i]) continue;
      // The first arrival is the fastest, and the one a route ending here takes.
      if (arrivedBy && !done[i]) arrivedBy[i] = at.edge;
      done[i] = 1;
      if (++nodesSettled % NODES_BETWEEN_ABORT_CHECKS === 0) signal?.throwIfAborted();

      const arrived = waiting.get(at.node);
      if (arrived) {
        for (const index of arrived) {
          const { offsetM } = targets[index]!;
          const seconds = at.cost + offsetM / WALK_METRES_PER_SECOND;
          if (seconds <= maxSeconds) travel[index] = { seconds, metres: at.metres + offsetM };
        }
        waiting.delete(at.node);
      }

      if (bounds && isOutside(bounds, tile.lon[i]!, tile.lat[i]!)) continue;
      // `at` is reused by the heap, but not before the next pop.
      const nodeFlags = tile.nodeFlags[i]!;
      for (let k = tile.first[i]!; k < tile.first[i + 1]!; k++) {
        if (!(tile.access[k]! & profile.access)) continue;
        const restricted = at.edge >= 0 && tile.edgeFlags[k]! & EDGE_RESTRICTED;
        if (restricted && isBanned(tile, k, at.edge, profile.restrictions)) continue;
        const seconds = at.cost + profile.seconds(tile, nodeFlags, k, at.bearing, at.motorway);
        onEdge?.(
          tile.lon[i]! / COORD_SCALE,
          tile.lat[i]! / COORD_SCALE,
          tile.toLon[k]! / COORD_SCALE,
          tile.toLat[k]! / COORD_SCALE,
          at.cost,
          seconds,
        );
        if (seconds > maxSeconds) continue;
        const motorway = (tile.edgeFlags[k]! & EDGE_MOTORWAY) !== 0;
        const order = estimate ? seconds + estimate(tile.toLon[k]!, tile.toLat[k]!) : seconds;
        const metres = at.metres + tile.len[k]!;
        const edge = edgeKey(tile.key, k);
        // Arrivals are expanded cheapest first, so the first one to take a road is the one its route came by.
        if (junction && arrivals && !through.has(edge)) through.set(edge, at.edge);
        heap.push(order, tile.toKey[k]!, metres, tile.brgEnd[k]!, motorway, edge, seconds);
      }
    }
    return { travel, nodesSettled, ...(arrivals && { arrivals: { nodes: arrivals, through } }) };
  }
}

function isOutside(bounds: SearchBounds, lon: number, lat: number): boolean {
  return lon < bounds.minLon || lon > bounds.maxLon || lat < bounds.minLat || lat > bounds.maxLat;
}

function hasBannedTurn(tile: GraphTile, node: number): boolean {
  for (let k = tile.first[node]!; k < tile.first[node + 1]!; k++) {
    if (tile.edgeFlags[k]! & EDGE_RESTRICTED) return true;
  }
  return false;
}

function isBanned(tile: GraphTile, outEdge: number, inEdge: number, modes: number): boolean {
  const bans = tile.turnBans.get(outEdge);
  if (!bans) return false;
  for (let j = 0; j < bans.length; j += 2) {
    if (bans[j] === inEdge && bans[j + 1]! & modes) return true;
  }
  return false;
}
