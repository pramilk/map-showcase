// What the transit worker does with each message. A day's timetable is downloaded and made ready once, then kept, so
// every later search on it, such as each step of dragging the start, takes only milliseconds.
//
// The walks at either end follow the streets, on the site's routing graph, when it can be reached; otherwise they are
// straight lines made longer, and the answer says which.

import type { Feature, Polygon } from 'geojson';
import { vehicleHeadingId, vehicleIconId } from '../../../shared/map/vehicleMarker';
import { USUAL_WALK_KMH } from '../../../shared/settings/speedPreference';
import type { Place } from '../domain/ConnectionScan';
import { type FareTable, journeyFare } from '../domain/fares';
import { hexKey } from '../domain/hexGrid';
import { firstRide, markLive } from '../domain/journeyLive';
import { type Journey, JourneyPlanner, type TripEnds, type WalkLeg } from '../domain/journeys';
import { LiveMatch, type LiveTime } from '../domain/liveMatch';
import { routeTimetable } from '../domain/routeTimetable';
import { StopDepartures } from '../domain/stopDepartures';
import { TransitNetwork } from '../domain/TransitNetwork';
import { type Access, TransitReach } from '../domain/TransitReach';
import type { DayKind, TransitDay, VehicleKind } from '../domain/transitDay';
import { transitLines } from '../domain/transitLines';
import { type WalkData, within } from '../domain/walkData';
import { MAX_END_WALK_SECONDS, walkSeconds } from '../domain/walking';
import { type LiveFeeds, secondsNow } from './liveFeeds';
import type { StreetWalk } from './streetWalk';
import type {
  HexProperties,
  LinesAnswer,
  PlanAnswer,
  PlanJob,
  ReachAnswer,
  ReachJob,
  StopAnswer,
  StopsAnswer,
  TimetableInfo,
  TransitMessage,
  TransitReply,
  VehiclesAnswer,
  VehiclesJob,
} from './transitMessages';

export class TransitDataError extends Error {}

const FAILED = 'The timetable could not be loaded. Check your connection and try again.';
/** The colour of a line whose feed gives it none: the site's deep green. */
const RIDE_COLOR = '#14513f';
/** The longest walk offered instead of a ride. */
const LONGEST_WALK_SECONDS = 60 * 60;
/** The back-ride search starts from the end of the service day: 6 am the next morning, in seconds after midnight. */
const LAST_BACK_ARRIVE_BY = 30 * 3600;
/** How much longer walks take at this speed than at the usual one; the usual where none is given. */
const paceOfWalk = (walkKmh?: number) =>
  walkKmh && walkKmh > 0 ? Math.round((USUAL_WALK_KMH / walkKmh) * 1000) / 1000 : 1;

/** The longest walk at either end, in seconds: as far as the walks reach where none is given. */
const maxWalkOf = (minutes?: number) => (minutes && minutes > 0 ? minutes * 60 : Number.POSITIVE_INFINITY);

/** Vehicles drawn as trains; the rest as buses. */
const RAIL_KINDS: ReadonlySet<VehicleKind> = new Set(['tram', 'subway', 'rail', 'monorail', 'cable', 'funicular']);
/** A vehicle not heard from for this many seconds is left off the map. */
const STALE = 300;
/** Walks from this many places are kept, so a pin let go where it was picked up costs nothing. */
const KEPT_WALKS = 24;

/** One day's timetable of a region, with its walks along the streets when they have been built. */
export interface Timetable {
  day: TransitDay;
  walk: WalkData | null;
  /** What rides cost, where the feeds say. */
  fares?: FareTable | null;
}

export type TimetableLoader = (region: string, kind: DayKind) => Promise<Timetable>;

/** Walks along the streets from a place, for up to `maxSeconds`; null where there is no street nearby. */
export type Walker = (place: Place, reach: TransitReach, maxSeconds: number) => Promise<StreetWalk | null>;

/** The way along the streets between two places on foot, as [lon, lat]; null where there is none. */
export type WalkPath = (from: Place, to: Place) => Promise<[number, number][] | null>;

interface Prepared {
  info: TimetableInfo;
  /** Every stop as a map point, made the first time it is asked for. */
  stops: () => StopsAnswer['stops'];
  departures: () => StopDepartures;
  /** Every line of the day, made the first time it is asked for. */
  lines: () => LinesAnswer['lines'];
  network: TransitNetwork;
  reach: TransitReach;
  planner: JourneyPlanner;
  fares: FareTable | null;
  live: LiveMatch;
  /** The network, reach and planner for a walking pace: 1 is the usual, 1.25 takes a quarter longer. */
  at: (pace: number) => Paced;
}

/** What depends on how fast someone walks. */
interface Paced {
  network: TransitNetwork;
  reach: TransitReach;
  planner: JourneyPlanner;
}

/** Lets a waiting cancel message arrive before the work starts. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

export class TransitService {
  readonly #load: TimetableLoader;
  readonly #walker: Walker | null;
  readonly #walkPath: WalkPath | null;
  readonly #paths = new Map<string, Promise<[number, number][] | null>>();
  readonly #prepared = new Map<string, Promise<Prepared>>();
  readonly #walks = new Map<string, Promise<StreetWalk | null>>();
  readonly #cancelled = new Set<number>();

  readonly #live: LiveFeeds | null;
  readonly #now: () => number;

  constructor(
    load: TimetableLoader,
    walker: Walker | null = null,
    walkPath: WalkPath | null = null,
    live: LiveFeeds | null = null,
    now: () => number = Date.now,
  ) {
    this.#load = load;
    this.#walker = walker;
    this.#walkPath = walkPath;
    this.#live = live;
    this.#now = now;
  }

  async handle(message: TransitMessage, reply: (message: TransitReply) => void): Promise<void> {
    if ('type' in message) {
      this.#cancelled.add(message.id);
      return;
    }
    const { id, job } = message;
    try {
      const key = `${job.region}/${job.kind}`;
      let prepared = this.#prepared.get(key);
      if (!prepared) {
        reply({ id, type: 'progress', progress: { loading: true } });
        prepared = this.#prepare(job.region, job.kind);
        this.#prepared.set(key, prepared);
        // A failed download is tried again next time.
        prepared.catch(() => this.#prepared.delete(key));
      }
      const ready = await prepared;
      await breathe();
      if (this.#cancelled.has(id)) return;
      const answer =
        job.type === 'reach'
          ? await this.#reach(ready, job)
          : job.type === 'plan'
            ? await this.#plan(ready, job)
            : job.type === 'lines'
              ? { type: 'lines' as const, info: ready.info, lines: ready.lines() }
              : job.type === 'timetable'
                ? {
                    type: 'timetable' as const,
                    info: ready.info,
                    timetable: routeTimetable(ready.network.day, job.route),
                  }
                : job.type === 'stops'
                  ? { type: 'stops' as const, info: ready.info, stops: ready.stops() }
                  : job.type === 'vehicles'
                    ? await this.#vehicles(ready, job)
                    : job.live
                      ? await this.#liveStop(ready, job.region, job.stop)
                      : stopAnswer(ready, job.stop, job.from);
      if (this.#cancelled.has(id)) return;
      reply({ id, type: 'done', result: answer });
    } catch (error) {
      reply({ id, type: 'failed', message: error instanceof TransitDataError ? error.message : FAILED });
    } finally {
      this.#cancelled.delete(id);
    }
  }

  async #prepare(region: string, kind: DayKind): Promise<Prepared> {
    const { day, walk, fares = null } = await this.#load(region, kind);
    const network = new TransitNetwork(day, walk);
    const usual: Paced = { network, reach: new TransitReach(network), planner: new JourneyPlanner(network) };
    const paces = new Map<number, Paced>();
    let lines: LinesAnswer['lines'] | undefined;
    let stops: StopsAnswer['stops'] | undefined;
    let departures: StopDepartures | undefined;
    return {
      stops: () => {
        stops ??= {
          type: 'FeatureCollection',
          features: day.stopNames.map((name, index) => ({
            type: 'Feature',
            properties: { index, name },
            geometry: { type: 'Point', coordinates: [network.stopLon(index), network.stopLat(index)] },
          })),
        };
        return stops;
      },
      departures: () => {
        departures ??= new StopDepartures(day);
        return departures;
      },
      lines: () => {
        lines ??= transitLines(day, RIDE_COLOR);
        return lines;
      },
      info: {
        region: day.region,
        kind: day.kind,
        date: day.date,
        validFrom: day.validFrom,
        validUntil: day.validUntil,
        agencies: day.agencies,
        streets: walk !== null,
        ...(fares && {
          fares: {
            currency: fares.currency,
            transferMinutes: fares.transferMinutes,
            services: fares.services,
            links: fares.links,
          },
        }),
      },
      fares,
      ...usual,
      live: new LiveMatch(day),
      // The same timetable for someone who walks slower or faster: made the first time that pace is asked for.
      at: (pace) => {
        if (pace === 1) return usual;
        let found = paces.get(pace);
        if (!found) {
          const faster = new TransitNetwork(day, walk, pace);
          found = { network: faster, reach: new TransitReach(faster), planner: new JourneyPlanner(faster) };
          paces.set(pace, found);
        }
        return found;
      },
    };
  }

  /** The walk along the streets from a place, or null to walk in straight lines instead. */
  async #walk(place: Place, reach: TransitReach, maxSeconds: number): Promise<StreetWalk | null> {
    if (!this.#walker || !reach.network.walk) return null;
    const key = `${place.lat.toFixed(5)},${place.lon.toFixed(5)},${maxSeconds}`;
    let walk = this.#walks.get(key);
    if (!walk) {
      walk = this.#walker(place, reach, maxSeconds).catch(() => null);
      this.#walks.set(key, walk);
      if (this.#walks.size > KEPT_WALKS) this.#walks.delete(this.#walks.keys().next().value as string);
    }
    return walk;
  }

  /**
   * What a walk from a place reaches, timed at the reach's pace. It goes as far as 15 minutes at the usual pace, or as
   * far as `maxWalk` seconds at the reach's pace where that is further.
   */
  async #access(place: Place, reach: TransitReach, maxWalk: number): Promise<{ access: Access; streets: boolean }> {
    const reachSeconds = Number.isFinite(maxWalk)
      ? Math.max(MAX_END_WALK_SECONDS, Math.ceil(maxWalk / reach.network.pace))
      : MAX_END_WALK_SECONDS;
    const walked = await this.#walk(place, reach, reachSeconds);
    if (!walked) return { access: reach.straightAccess(place, reachSeconds), streets: false };
    const { network } = reach;
    const hexes =
      network.pace === 1
        ? walked.hexes
        : new Map([...walked.hexes].map(([key, seconds]) => [key, network.paced(seconds)]));
    return {
      access: {
        stops: { index: [...walked.stops.keys()], seconds: [...walked.stops.values()].map((s) => network.paced(s)) },
        hexes,
      },
      streets: true,
    };
  }

  async #reach(prepared: Prepared, job: ReachJob): Promise<ReachAnswer> {
    const ready = { ...prepared, ...prepared.at(paceOfWalk(job.walkKmh)) };
    const { access, streets } = await this.#access(job.origin, ready.reach, maxWalkOf(job.maxWalkMinutes));
    const result = ready.reach.reach(
      {
        time: job.time,
        arrive: job.arrive ?? false,
        windowMinutes: job.windowMinutes,
        maxMinutes: job.maxMinutes,
        ...(job.maxWalkMinutes && job.maxWalkMinutes > 0 && { maxWalkSeconds: job.maxWalkMinutes * 60 }),
      },
      access,
    );
    const features: Feature<Polygon, HexProperties>[] = [];
    for (let i = 0; i < result.q.length; i++) {
      features.push({
        type: 'Feature',
        properties: {
          index: i,
          m: Math.round(result.typical[i]! / 6) / 10,
          lo: Math.round(result.best[i]! / 60),
          // A departure that does not get there at all is not a number of minutes.
          hi: result.worst[i]! >= 0xffff ? -1 : Math.round(result.worst[i]! / 60),
          via: result.via[i] ?? '',
          t: result.sampleTime[i]!,
        },
        geometry: { type: 'Polygon', coordinates: [ready.reach.grid.ring(result.q[i]!, result.r[i]!)] },
      });
    }
    const routes: ReachAnswer['routes'] = {};
    const { day } = ready.network;
    for (const via of new Set(result.via)) {
      for (const part of via ? via.split('>') : []) {
        const index = Number(part);
        const route = day.routes[index];
        if (route && !routes[index]) {
          routes[index] = { name: route.name, color: route.color, textColor: route.textColor, vehicle: route.kind };
        }
      }
    }
    return {
      type: 'reach',
      info: { ...ready.info, streets },
      routes,
      hexes: { type: 'FeatureCollection', features },
      samples: result.samples,
      nearStop: within(access.stops, maxWalkOf(job.maxWalkMinutes)).index.length > 0,
    };
  }

  /** Fills in the way along the streets of every walk, so the map draws where to walk, not a straight line. */
  async #walkPaths(journeys: Journey[], from: Place, to: Place): Promise<void> {
    const find = this.#walkPath;
    if (!find) return;
    const legs = journeys.flatMap((journey) => journey.legs.filter((leg): leg is WalkLeg => leg.kind === 'walk'));
    await Promise.all(
      legs.map(async (leg) => {
        const a = leg.from ?? from;
        const b = leg.to ?? to;
        const key = `${a.lat},${a.lon}>${b.lat},${b.lon}`;
        let path = this.#paths.get(key);
        if (!path) {
          path = find(a, b).catch(() => null);
          this.#paths.set(key, path);
          if (this.#paths.size > 200) this.#paths.delete(this.#paths.keys().next().value as string);
        }
        const found = await path;
        if (found) leg.path = found;
      }),
    );
  }

  /** The vehicles of the routes asked for, each going the way asked for, in its route's colours. */
  async #vehicles(ready: Prepared, job: VehiclesJob): Promise<VehiclesAnswer> {
    const { day } = ready.network;
    const wanted = new Set(job.want.map(({ route, headsign }) => `${route}/${headsign}`));
    // Only the agencies that run those routes are asked.
    const agencies = new Set(job.want.map(({ route }) => (day.routeIds[route] ?? '').split(':')[0] ?? ''));
    const feeds = wanted.size > 0 ? ((await this.#live?.get(job.region, 'vehicles', agencies)) ?? []) : [];
    const now = Math.floor(this.#now() / 1000);
    // Any not heard from for a while is not one to catch.
    const running = ready.live
      .vehicles(feeds, now, (route, headsign) => wanted.has(`${route}/${headsign}`))
      .filter((vehicle) => vehicle.age <= STALE);
    const features = running.map((vehicle, index) => {
      const route = day.routes[vehicle.route];
      const color = route?.color || RIDE_COLOR;
      const ink = route?.textColor || '#ffffff';
      const kind = route?.kind ?? 'bus';
      return {
        type: 'Feature' as const,
        properties: {
          index,
          route: vehicle.route,
          name: route?.name ?? '',
          color,
          ink,
          vehicle: kind,
          headsign: vehicle.headsign,
          label: vehicle.label,
          age: vehicle.age,
          bearing: vehicle.bearing ?? -1,
          icon: vehicleIconId(RAIL_KINDS.has(kind) ? 'train' : 'bus', color, ink),
          heading: vehicleHeadingId(color),
        },
        geometry: { type: 'Point' as const, coordinates: [vehicle.lon, vehicle.lat] },
      };
    });
    return {
      type: 'vehicles',
      info: ready.info,
      vehicles: { type: 'FeatureCollection', features },
      reached: feeds.length > 0,
    };
  }

  /** What leaves a stop from now, when it is now due. */
  async #liveStop(ready: Prepared, region: string, stop: number): Promise<StopAnswer> {
    // Only the agency the stop belongs to is asked.
    const agency = (ready.network.day.stopIds[stop] ?? '').split(':')[0] ?? '';
    const feeds = (await this.#live?.get(region, 'trips', new Set([agency]))) ?? [];
    const nowMs = this.#now();
    const from = secondsNow(ready.network.day.timeZone, nowMs);
    const due = ready.live.at(stop, feeds, Math.floor(nowMs / 1000), from);
    return { ...stopAnswer(ready, stop, from, due), live: { from, reached: feeds.length > 0 } };
  }

  async #plan(prepared: Prepared, job: PlanJob): Promise<PlanAnswer> {
    const ready = { ...prepared, ...prepared.at(paceOfWalk(job.walkKmh)) };
    const maxWalk = maxWalkOf(job.maxWalkMinutes);
    const [start, end] = await Promise.all([
      this.#access(job.from, ready.reach, maxWalk),
      this.#access(job.to, ready.reach, maxWalk),
    ]);
    // All the way on foot: along the streets if B is within the walk from A, otherwise estimated in a straight line.
    const { plane } = ready.network;
    const { q, r } = ready.reach.grid.at(plane.x(job.to.lon), plane.y(job.to.lat));
    const onFoot =
      start.access.hexes.get(hexKey(q, r)) ??
      ready.network.paced(
        walkSeconds(
          Math.hypot(plane.x(job.to.lon) - plane.x(job.from.lon), plane.y(job.to.lat) - plane.y(job.from.lat)),
        ),
      );
    const ends: TripEnds = {
      access: within(start.access.stops, maxWalk),
      egress: within(end.access.stops, maxWalk),
      walkAll: onFoot <= LONGEST_WALK_SECONDS ? onFoot : null,
    };
    const journeys = job.arrive
      ? ready.planner.planArriving(ends, job.time, job.count)
      : ready.planner.plan(ends, job.time, job.count);
    await this.#walkPaths(journeys, job.from, job.to);
    if (job.live && !job.arrive) await this.#markLate(ready, job.region, journeys);
    if (ready.fares) {
      // Walking all the way costs nothing, and a fare would only be noise on it.
      for (const journey of journeys) {
        if (firstRide(journey)) journey.fare = journeyFare(ready.fares, ready.network.day, journey);
      }
    }
    const lastBack = this.#lastBack(ready.planner, ends);
    return {
      type: 'plan',
      info: { ...ready.info, streets: start.streets && end.streets },
      journeys,
      lastBack,
    };
  }

  /** Asks the agencies of the first rides how late each is, and marks the rides. A failed ask marks nothing. */
  async #markLate(ready: Prepared, region: string, journeys: Journey[]): Promise<void> {
    const agencies = new Set(journeys.flatMap((journey) => firstRide(journey)?.from.id?.split(':')[0] ?? []));
    if (agencies.size === 0) return;
    const feeds = (await this.#live?.get(region, 'trips', agencies).catch(() => [])) ?? [];
    if (feeds.length === 0) return;
    const nowMs = this.#now();
    const local = secondsNow(ready.network.day.timeZone, nowMs);
    const asked = new Map<number, ReadonlyMap<number, LiveTime>>();
    markLive(journeys, ready.network.day, (stop) => {
      let due = asked.get(stop);
      if (!due) {
        due = ready.live.at(stop, feeds, Math.floor(nowMs / 1000), local);
        asked.set(stop, due);
      }
      return due;
    });
  }

  /** The latest ride from B back to A in the day's timetable, or null when only a walk would do. */
  #lastBack(planner: Prepared['planner'], ends: TripEnds): PlanAnswer['lastBack'] {
    const [last] = planner.planArriving({ ...ends, access: ends.egress, egress: ends.access }, LAST_BACK_ARRIVE_BY, 1);
    return last?.legs.some((leg) => leg.kind === 'ride') ? { depart: last.depart, arrive: last.arrive } : null;
  }
}

function stopAnswer(ready: Prepared, stop: number, from: number, live?: ReadonlyMap<number, LiveTime>): StopAnswer {
  const departures = ready.departures().at(stop, from, 3, live);
  const { day } = ready.network;
  const routes: StopAnswer['routes'] = {};
  for (const { route } of departures.lines) {
    const info = day.routes[route];
    if (info) routes[route] = { name: info.name, color: info.color, textColor: info.textColor, vehicle: info.kind };
  }
  return { type: 'stop', info: ready.info, stop, departures, routes };
}
