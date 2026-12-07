// Ways to get from A to B: the earliest arrival leaving at a time, then the next one leaving after it, and so on, so
// the options are a list of departures as a timetable or journey planner shows them. To arrive by a time, the same
// backwards: the latest departure that gets there, then the one before it.

import { ConnectionScan, UNREACHED, Via } from './ConnectionScan';
import type { JourneyFare } from './fares';
import { ReverseConnectionScan, TOO_LATE } from './ReverseConnectionScan';
import type { TransitNetwork } from './TransitNetwork';
import type { VehicleKind } from './transitDay';
import type { Walked } from './walkData';

export interface Stop {
  /** The feed's own id, as "<feed>:<id>", where it is known. */
  id?: string;
  name: string;
  lat: number;
  lon: number;
}

export interface WalkLeg {
  kind: 'walk';
  /** The way along the streets, as [lon, lat], once worked out; else a straight line is drawn. */
  path?: [number, number][];
  /** Null for the start or end of the journey, which are not stops. */
  from: Stop | null;
  to: Stop | null;
  depart: number;
  arrive: number;
}

export interface RideLeg {
  kind: 'ride';
  /** The route, by number into the day's routes. */
  routeIndex: number;
  route: string;
  description: string;
  vehicle: VehicleKind;
  color: string;
  textColor: string;
  agency: string;
  headsign: string;
  from: Stop;
  to: Stop;
  depart: number;
  arrive: number;
  /** The way the vehicle goes, as [lon, lat]: along its shape, or else from stop to stop. */
  path: [number, number][];
  stops: number;
  /** The stops passed on the way, between the one where you get on and the one where you get off. */
  between: Stop[];
  /** What live data says of this ride's trip, where it was asked for and has something to say: seconds late. */
  live?: { late: number };
}

export type Leg = WalkLeg | RideLeg;

export interface Journey {
  /** Seconds after midnight. */
  depart: number;
  arrive: number;
  legs: Leg[];
  /** What the trip costs, where the region's fares are known. */
  fare?: JourneyFare;
}

/** The walks at each end of a trip: to the stops near A, from the stops near B, and all the way, if it can be. */
export interface TripEnds {
  access: Walked;
  egress: Walked;
  /** Seconds to walk from A to B, or null when that is too far to offer. */
  walkAll: number | null;
}

/** How long after the asked time options are looked for. */
const LOOK_AHEAD_SECONDS = 3 * 3600;
/** The longest walk offered when no ride is quicker. */
const LONGEST_WALK_SECONDS = 60 * 60;
/** Each vehicle boarded counts as this much longer, so a change must save more than it to be chosen. */
const BOARDING_PENALTY_SECONDS = 5 * 60;
/** The longest journey searched for. */
const LONGEST_SECONDS = 4 * 3600;

export class JourneyPlanner {
  readonly #scan: ConnectionScan;
  /** Made the first time a trip is planned to arrive by a time. */
  #reverse: ReverseConnectionScan | null = null;

  constructor(readonly network: TransitNetwork) {
    this.#scan = new ConnectionScan(network);
  }

  /** Up to `count` journeys leaving at or after `leave`, each leaving later than the one before. */
  plan(ends: TripEnds, leave: number, count: number, signal?: AbortSignal): Journey[] {
    const journeys: Journey[] = [];
    const seen = new Set<string>();
    const walkAll = ends.walkAll ?? Number.POSITIVE_INFINITY;
    let time = leave;
    while (journeys.length < count && time <= leave + LOOK_AHEAD_SECONDS) {
      signal?.throwIfAborted();
      const journey = this.#earliest(ends, time);
      if (!journey) break;
      const key = ridesOf(journey);
      if (!seen.has(key)) {
        seen.add(key);
        // Leaving earlier to arrive no sooner is never worth offering.
        while (journeys.length > 0 && (journeys[journeys.length - 1]?.arrive ?? 0) >= journey.arrive) journeys.pop();
        journeys.push(journey);
      }
      // The next option leaves at least a minute after this one.
      time = journey.depart + 60;
    }
    // The whole way on foot is offered when no ride is found, or when it gets there no later than the first ride.
    const first = journeys[0];
    if (walkAll <= LONGEST_WALK_SECONDS && (!first || leave + walkAll <= first.arrive)) {
      journeys.unshift({ depart: leave, arrive: leave + walkAll, legs: [walk(null, null, leave, leave + walkAll)] });
    }
    return journeys.slice(0, count);
  }

  /**
   * Up to `count` journeys arriving at or before `arriveBy`, in the order they leave: the one that leaves latest, and
   * the ones before it, each arriving earlier than the next.
   */
  planArriving(ends: TripEnds, arriveBy: number, count: number, signal?: AbortSignal): Journey[] {
    const journeys: Journey[] = [];
    const seen = new Set<string>();
    const walkAll = ends.walkAll ?? Number.POSITIVE_INFINITY;
    let time = arriveBy;
    while (journeys.length < count && time >= arriveBy - LOOK_AHEAD_SECONDS) {
      signal?.throwIfAborted();
      const journey = this.#latest(ends, time);
      if (!journey) break;

      const key = ridesOf(journey);
      if (!seen.has(key)) {
        seen.add(key);
        // Arriving earlier without leaving any later is never worth offering.
        while (journeys.length > 0 && (journeys[journeys.length - 1]?.depart ?? 0) <= journey.depart) journeys.pop();
        journeys.push(journey);
      }
      // The next option arrives at least a minute before this one.
      time = journey.arrive - 60;
    }
    journeys.reverse();
    // The whole way on foot is offered when no ride is found, or when it leaves no earlier than the latest ride.
    const latest = journeys[journeys.length - 1];
    const leaveOnFoot = arriveBy - walkAll;
    if (walkAll <= LONGEST_WALK_SECONDS && (!latest || leaveOnFoot >= latest.depart)) {
      journeys.push({ depart: leaveOnFoot, arrive: arriveBy, legs: [walk(null, null, leaveOnFoot, arriveBy)] });
    }
    return journeys.slice(-count);
  }

  #latest({ access, egress }: TripEnds, arriveBy: number): Journey | null {
    const { network } = this;
    this.#reverse ??= new ReverseConnectionScan(network);
    const scan = this.#reverse;
    scan.scan(egress, arriveBy, arriveBy - LONGEST_SECONDS, BOARDING_PENALTY_SECONDS);

    let first = -1;
    let bestCost = TOO_LATE;
    let walked = 0;
    for (let i = 0; i < access.index.length; i++) {
      const stop = access.index[i]!;
      const seconds = access.seconds[i]!;
      const cost = scan.costAt(stop);
      if (cost !== TOO_LATE && cost - seconds > bestCost && scan.via[stop] !== Via.Start) {
        first = stop;
        bestCost = cost - seconds;
        walked = seconds;
      }
    }
    if (first < 0) return null;

    // On from the first stop to the last, a leg at a time.
    let time = scan.departure[first]!;
    const legs: Leg[] = [walk(null, this.#stop(first), time - walked, time)];
    let stop = first;
    for (let guard = 0; guard < 64; guard++) {
      const via = scan.via[stop];
      if (via === Via.Ride) {
        const ride = this.#ride(scan.boardedAt[stop]!, scan.alightedAt[stop]!);
        legs.push(ride);
        time = ride.arrive;
        stop = network.to[scan.alightedAt[stop]!]!;
      } else if (via === Via.Walk) {
        const next = scan.walkedTo[stop]!;
        legs.push(walk(this.#stop(stop), this.#stop(next), time, time + scan.walkSeconds[stop]!));
        time += scan.walkSeconds[stop]!;
        stop = next;
      } else if (via === Via.Start) {
        legs.push(walk(this.#stop(stop), null, time, time + scan.walkSeconds[stop]!));
        time += scan.walkSeconds[stop]!;
        break;
      } else return null;
    }
    if (!legs.some((leg) => leg.kind === 'ride') || time > arriveBy) return null;
    return { depart: legs[0]!.depart, arrive: time, legs: joinWalks(legs) };
  }

  #earliest({ access, egress }: TripEnds, leave: number): Journey | null {
    const scan = this.#scan;
    const { network } = this;
    scan.scan(access, leave, leave + LONGEST_SECONDS, BOARDING_PENALTY_SECONDS);

    let bestStop = -1;
    let bestCost = UNREACHED;
    let bestTime = UNREACHED;
    let bestWalk = 0;
    for (let i = 0; i < egress.index.length; i++) {
      const stop = egress.index[i]!;
      const seconds = egress.seconds[i]!;
      const cost = scan.costAt(stop);
      if (cost !== UNREACHED && cost + seconds < bestCost && scan.via[stop] !== Via.Start) {
        bestStop = stop;
        bestCost = cost + seconds;
        bestTime = scan.arrival[stop]! + seconds;
        bestWalk = seconds;
      }
    }
    if (bestStop < 0) return null;

    // Back from the last stop to the first, a leg at a time.
    const legs: Leg[] = [walk(this.#stop(bestStop), null, bestTime - bestWalk, bestTime)];
    let stop = bestStop;
    for (let guard = 0; guard < 64; guard++) {
      const via = scan.via[stop];
      if (via === Via.Ride) {
        const board = scan.boardedAt[stop]!;
        legs.unshift(this.#ride(board, scan.alightedAt[stop]!));
        stop = network.from[board]!;
      } else if (via === Via.Walk) {
        const previous = scan.walkedFrom[stop]!;
        legs.unshift(walk(this.#stop(previous), this.#stop(stop), scan.arrival[previous]!, scan.arrival[stop]!));
        stop = previous;
      } else break;
    }
    // Leave home just in time for the first ride, not at the time asked.
    const firstRide = legs.find((leg) => leg.kind === 'ride');
    if (!firstRide) return null;
    const walked = scan.walkedFrom[stop]!;
    legs.unshift(walk(null, this.#stop(stop), firstRide.depart - walked, firstRide.depart));
    return { depart: firstRide.depart - walked, arrive: bestTime, legs: joinWalks(legs) };
  }

  #stop(stop: number): Stop {
    const { network } = this;
    return {
      id: network.day.stopIds[stop] ?? '',
      name: network.day.stopNames[stop] ?? '',
      lat: network.stopLat(stop),
      lon: network.stopLon(stop),
    };
  }

  #ride(board: number, alight: number): RideLeg {
    const { network } = this;
    const { day } = network;
    const run = network.run[board]!;
    const trip = network.tripOf(run);
    const route = day.routes[day.tripRoute[trip]!]!;
    const pattern = day.tripPattern[trip]!;
    const first = day.patternStart[pattern]!;
    const onFrom = network.position[board]!;
    const onTo = network.position[alight]! + 1;
    const stops = onTo - onFrom;
    const shape = day.patternShape[pattern]!;
    const path: [number, number][] = [];
    if (shape >= 0) {
      // Along the path the vehicle takes: from the stop where you get on, through the shape's points between, to the
      // stop where you get off.
      const base = day.shapeStart[shape]!;
      const boardStop = day.patternStops[first + onFrom]!;
      const alightStop = day.patternStops[first + onTo]!;
      path.push([network.stopLon(boardStop), network.stopLat(boardStop)]);
      for (let i = day.patternCut[first + onFrom]! + 1; i <= day.patternCut[first + onTo]!; i++) {
        path.push([day.shapeLon[base + i]! / 1e6, day.shapeLat[base + i]! / 1e6]);
      }
      path.push([network.stopLon(alightStop), network.stopLat(alightStop)]);
    }
    if (path.length < 2) {
      path.length = 0;
      for (let i = onFrom; i <= onTo; i++) {
        const stop = day.patternStops[first + i]!;
        path.push([network.stopLon(stop), network.stopLat(stop)]);
      }
    }
    return {
      kind: 'ride',
      routeIndex: day.tripRoute[trip]!,
      route: route.name,
      description: route.description,
      vehicle: route.kind,
      color: route.color,
      textColor: route.textColor,
      agency: day.agencies[route.agency]?.name ?? '',
      headsign: day.headsigns[day.tripHeadsign[trip]!] ?? '',
      from: this.#stop(network.from[board]!),
      to: this.#stop(network.to[alight]!),
      depart: network.departure[board]!,
      arrive: network.arrival[alight]!,
      path,
      stops,
      between: Array.from({ length: Math.max(0, stops - 1) }, (_, i) =>
        this.#stop(day.patternStops[first + onFrom + 1 + i]!),
      ),
    };
  }
}

/** The rides of a journey and when each leaves, to tell two options apart. */
const ridesOf = (journey: Journey) =>
  journey.legs
    .filter((leg): leg is RideLeg => leg.kind === 'ride')
    .map((leg) => `${leg.route}@${leg.depart}`)
    .join('|');

const walk = (from: Stop | null, to: Stop | null, depart: number, arrive: number): WalkLeg => ({
  kind: 'walk',
  from,
  to,
  depart,
  arrive,
});

/** Two walks in a row become one, and a walk of no time is dropped. */
function joinWalks(legs: Leg[]): Leg[] {
  const joined: Leg[] = [];
  for (const leg of legs) {
    const last = joined[joined.length - 1];
    if (leg.kind === 'walk' && last?.kind === 'walk') {
      joined[joined.length - 1] = { ...last, to: leg.to, arrive: leg.arrive };
    } else joined.push(leg);
  }
  return joined.filter((leg) => leg.kind === 'ride' || leg.arrive > leg.depart);
}
