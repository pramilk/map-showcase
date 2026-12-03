// Matches live data to a day's timetable by the feeds' own ids: which route each vehicle is on and where it is going,
// and when each trip is now due at a stop.
//
// Feeds predict differently: King County gives a time at every stop still to come, Sound Transit only at the next one
// or two. Where a trip has no prediction for a stop, the delay at the last stop before it that has one is carried on;
// where its predictions are all for stops after this one, it has gone by.

import type { LiveFeed } from './gtfsRealtime';
import { feedId, type TransitDay } from './transitDay';

/** When a trip is now due at a stop, in seconds after midnight, and how late that is; or that it will not come. */
export type LiveTime = { time: number; late: number } | 'gone';

export interface MatchedVehicle {
  lat: number;
  lon: number;
  /** The route, as an index into the day's routes, or -1 where it is not in the timetable. */
  route: number;
  headsign: string;
  label: string;
  /** Seconds since it was last heard from. */
  age: number;
  /** Which way it is going, in degrees clockwise from north: the feed's, or its trip's way at that point; or null. */
  bearing: number | null;
}

/** Degrees clockwise from north, from one point to the next, on a plane scaled at their latitude. */
function bearingOf(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const x = (lon2 - lon1) * Math.cos((lat1 * Math.PI) / 180);
  const y = lat2 - lat1;
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

/**
 * The way a trip goes at a point: the direction of the part of its path nearest the point. The path is its shape, or
 * its stops in order where it has none. Null for a path of fewer than two points.
 */
export function tripBearing(day: TransitDay, trip: number, lat: number, lon: number): number | null {
  const pattern = day.tripPattern[trip] as number;
  const shape = day.patternShape[pattern] as number;
  const xs: number[] = [];
  const ys: number[] = [];
  if (shape >= 0) {
    for (let i = day.shapeStart[shape] as number; i < (day.shapeStart[shape + 1] as number); i++) {
      xs.push((day.shapeLon[i] as number) / 1e6);
      ys.push((day.shapeLat[i] as number) / 1e6);
    }
  } else {
    for (let i = day.patternStart[pattern] as number; i < (day.patternStart[pattern + 1] as number); i++) {
      const stop = day.patternStops[i] as number;
      xs.push((day.stopLon[stop] as number) / 1e6);
      ys.push((day.stopLat[stop] as number) / 1e6);
    }
  }
  const scale = Math.cos((lat * Math.PI) / 180);
  let best = Number.POSITIVE_INFINITY;
  let bearing: number | null = null;
  for (let i = 0; i + 1 < xs.length; i++) {
    const ax = (xs[i] as number) * scale;
    const ay = ys[i] as number;
    const dx = (xs[i + 1] as number) * scale - ax;
    const dy = (ys[i + 1] as number) - ay;
    const length = dx * dx + dy * dy;
    if (length === 0) continue;
    const t = Math.max(0, Math.min(1, ((lon * scale - ax) * dx + (lat - ay) * dy) / length));
    const distance = (lon * scale - ax - t * dx) ** 2 + (lat - ay - t * dy) ** 2;
    if (distance < best) {
      best = distance;
      bearing = bearingOf(xs[i] as number, ys[i] as number, xs[i + 1] as number, ys[i + 1] as number);
    }
  }
  return bearing;
}

/** Seconds after midnight of a time in seconds since 1970, given the same of now; near a scheduled time. */
export function localSeconds(epoch: number, nowEpoch: number, nowLocal: number, near: number): number {
  let local = nowLocal + (epoch - nowEpoch);
  // Trips after midnight belong to the day before, whose times run past 24 hours.
  if (near - local > 43_200) local += 86_400;
  return local;
}

export class LiveMatch {
  readonly #day: TransitDay;
  #trips: Map<string, number> | undefined;
  #routes: Map<string, number> | undefined;

  constructor(day: TransitDay) {
    this.#day = day;
  }

  trip(feed: string, id: string): number | undefined {
    this.#trips ??= new Map(this.#day.tripIds.map((each, index) => [each, index]));
    return this.#trips.get(feedId(feed, id));
  }

  route(feed: string, id: string): number | undefined {
    this.#routes ??= new Map(this.#day.routeIds.map((each, index) => [each, index]));
    return this.#routes.get(feedId(feed, id));
  }

  /**
   * The vehicles, each with its route and where it is going where the timetable knows them, and which way it is
   * heading; only those `keep` keeps, when it is given.
   */
  vehicles(
    feeds: readonly { feed: string; live: LiveFeed }[],
    nowEpoch: number,
    keep: (route: number, headsign: string) => boolean = () => true,
  ): MatchedVehicle[] {
    const day = this.#day;
    return feeds.flatMap(({ feed, live }) =>
      live.vehicles.flatMap((vehicle) => {
        const trip = vehicle.tripId ? this.trip(feed, vehicle.tripId) : undefined;
        const route = (trip !== undefined ? (day.tripRoute[trip] as number) : this.route(feed, vehicle.routeId)) ?? -1;
        const headsign = trip !== undefined ? (day.headsigns[day.tripHeadsign[trip] as number] ?? '') : '';
        if (!keep(route, headsign)) return [];
        return [
          {
            lat: vehicle.lat,
            lon: vehicle.lon,
            route,
            headsign,
            label: vehicle.label,
            age: Math.max(0, nowEpoch - (vehicle.timestamp || live.timestamp)),
            bearing: vehicle.bearing ?? (trip !== undefined ? tripBearing(day, trip, vehicle.lat, vehicle.lon) : null),
          },
        ];
      }),
    );
  }

  /** When each trip with live data is now due to leave `stop`, by trip index. */
  at(stop: number, feeds: readonly { feed: string; live: LiveFeed }[], nowEpoch: number, nowLocal: number) {
    const day = this.#day;
    const due = new Map<number, LiveTime>();
    const stopId = day.stopIds[stop];
    for (const { feed, live } of feeds) {
      for (const update of live.trips) {
        const trip = this.trip(feed, update.tripId);
        if (trip === undefined) continue;
        const pattern = day.tripPattern[trip] as number;
        const first = day.patternStart[pattern] as number;
        const last = day.patternStart[pattern + 1] as number;
        let position = -1;
        for (let i = first; i < last - 1; i++) {
          if (day.patternStops[i] === stop) {
            position = i - first;
            break;
          }
        }
        if (position < 0) continue;
        if (update.cancelled) {
          due.set(trip, 'gone');
          continue;
        }
        const scheduled = (at: number) =>
          (day.tripStart[trip] as number) + (day.times[2 * ((day.timeStart[trip] as number) + at) + 1] as number);
        const leaves = scheduled(position);
        // The prediction for this stop, or the last before it, carried on.
        let before = -1;
        let late: number | null = null;
        let after = false;
        for (const call of update.stops) {
          if (call.skipped && feedId(feed, call.stopId) === stopId) {
            late = null;
            before = Number.POSITIVE_INFINITY;
            break;
          }
          let at = -1;
          for (let i = first; i < last; i++) {
            if (day.stopIds[day.patternStops[i] as number] === feedId(feed, call.stopId)) {
              at = i - first;
              break;
            }
          }
          if (at < 0) continue;
          if (at > position) {
            after = true;
            continue;
          }
          if (at < before) continue;
          const there = scheduled(at);
          const delay = call.time > 0 ? localSeconds(call.time, nowEpoch, nowLocal, there) - there : call.delay;
          if (delay === null) continue;
          before = at;
          late = delay;
        }
        if (before === Number.POSITIVE_INFINITY) {
          due.set(trip, 'gone');
          continue;
        }
        if (late === null) {
          // Nothing for this stop or before it: gone by if it has passed later ones, else the trip's own delay.
          if (after) {
            due.set(trip, 'gone');
            continue;
          }
          if (update.delay === null) continue;
          late = update.delay;
        }
        due.set(trip, { time: leaves + late, late });
      }
    }
    return due;
  }
}
