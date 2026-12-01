import { carProfile } from './carProfile';
import type { GraphTile } from './GraphTile';
import { EDGE_MOTORWAY, EDGE_RESTRICTED, edgeKey, nodeKeyIndex, nodeKeyTile, tileKeyX, tileKeyY } from './graphFormat';
import { MinHeap } from './MinHeap';
import { remainingSeconds } from './remainingSeconds';
import type { SearchBounds } from './SearchBounds';
import type { RoadPoint } from './snapToRoad';
import type { TileProvider } from './TileProvider';
import type { Arrivals } from './tracePath';
import type { TravelProfile } from './TravelProfile';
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
 * Turn restrictions are checked against the edge a node was first reached by, so a banned best arrival can hide
 * a slightly slower legal one.
 */
export class OneToManySearch {
  readonly #tiles: TileProvider;

  constructor(tiles: TileProvider) {
    this.#tiles = tiles;
  }

  async run(source: RoadPoint, targets: readonly RoadPoint[], options: SearchOptions): Promise<SearchOutcome> {
    const { maxSeconds, bounds, signal, profile = carProfile, toward } = options;
    const estimate = toward && remainingSeconds(toward, profile.maxMetresPerSecond);
    const arrivals = options.paths ? new Map<number, Float64Array>() : undefined;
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

    while (waiting.size > 0) {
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
      if (!tile || i >= tile.n || done[i]) continue;
      done[i] = 1;
      if (arrivedBy) arrivedBy[i] = at.edge;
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
        if (seconds > maxSeconds) continue;
        const motorway = (tile.edgeFlags[k]! & EDGE_MOTORWAY) !== 0;
        const order = estimate ? seconds + estimate(tile.toLon[k]!, tile.toLat[k]!) : seconds;
        const metres = at.metres + tile.len[k]!;
        heap.push(order, tile.toKey[k]!, metres, tile.brgEnd[k]!, motorway, edgeKey(tile.key, k), seconds);
      }
    }
    return { travel, nodesSettled, ...(arrivals && { arrivals }) };
  }
}

function isOutside(bounds: SearchBounds, lon: number, lat: number): boolean {
  return lon < bounds.minLon || lon > bounds.maxLon || lat < bounds.minLat || lat > bounds.maxLat;
}

function isBanned(tile: GraphTile, outEdge: number, inEdge: number, modes: number): boolean {
  const bans = tile.turnBans.get(outEdge);
  if (!bans) return false;
  for (let j = 0; j < bans.length; j += 2) {
    if (bans[j] === inEdge && bans[j + 1]! & modes) return true;
  }
  return false;
}
