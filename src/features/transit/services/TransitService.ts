// What the transit worker does with each message. A day's timetable is downloaded and made ready once, then kept, so
// every later search on it, such as each step of dragging the start, takes only milliseconds.
//
// The walks at either end follow the streets, on the site's routing graph, when it can be reached; otherwise they are
// straight lines made longer, and the answer says which.

import type { Feature, Polygon } from 'geojson';
import type { Place } from '../domain/ConnectionScan';
import { hexKey } from '../domain/hexGrid';
import { type Journey, JourneyPlanner, type TripEnds, type WalkLeg } from '../domain/journeys';
import { routeTimetable } from '../domain/routeTimetable';
import { StopDepartures } from '../domain/stopDepartures';
import { TransitNetwork } from '../domain/TransitNetwork';
import { type Access, TransitReach } from '../domain/TransitReach';
import type { DayKind, TransitDay } from '../domain/transitDay';
import { transitLines } from '../domain/transitLines';
import type { WalkData } from '../domain/walkData';
import { MAX_END_WALK_SECONDS, walkSeconds } from '../domain/walking';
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
} from './transitMessages';

export class TransitDataError extends Error {}

const FAILED = 'The timetable could not be loaded. Check your connection and try again.';
/** The colour of a line whose feed gives it none: the site's deep green. */
const RIDE_COLOR = '#14513f';
/** The longest walk offered instead of a ride. */
const LONGEST_WALK_SECONDS = 60 * 60;
/** Walks from this many places are kept, so a pin let go where it was picked up costs nothing. */
const KEPT_WALKS = 24;

/** One day's timetable of a region, with its walks along the streets when they have been built. */
export interface Timetable {
  day: TransitDay;
  walk: WalkData | null;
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

  constructor(load: TimetableLoader, walker: Walker | null = null, walkPath: WalkPath | null = null) {
    this.#load = load;
    this.#walker = walker;
    this.#walkPath = walkPath;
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
    const { day, walk } = await this.#load(region, kind);
    const network = new TransitNetwork(day, walk);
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
      },
      network,
      reach: new TransitReach(network),
      planner: new JourneyPlanner(network),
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

  async #access(place: Place, reach: TransitReach): Promise<{ access: Access; streets: boolean }> {
    const walked = await this.#walk(place, reach, MAX_END_WALK_SECONDS);
    if (!walked) return { access: reach.straightAccess(place), streets: false };
    return {
      access: { stops: { index: [...walked.stops.keys()], seconds: [...walked.stops.values()] }, hexes: walked.hexes },
      streets: true,
    };
  }

  async #reach(ready: Prepared, job: ReachJob): Promise<ReachAnswer> {
    const { access, streets } = await this.#access(job.origin, ready.reach);
    const result = ready.reach.reach(job, access);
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
      nearStop: access.stops.index.length > 0,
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

  async #plan(ready: Prepared, job: PlanJob): Promise<PlanAnswer> {
    const [start, end] = await Promise.all([this.#access(job.from, ready.reach), this.#access(job.to, ready.reach)]);
    // All the way on foot: along the streets if B is within the walk from A, otherwise estimated in a straight line.
    const { plane } = ready.network;
    const { q, r } = ready.reach.grid.at(plane.x(job.to.lon), plane.y(job.to.lat));
    const onFoot =
      start.access.hexes.get(hexKey(q, r)) ??
      walkSeconds(Math.hypot(plane.x(job.to.lon) - plane.x(job.from.lon), plane.y(job.to.lat) - plane.y(job.from.lat)));
    const ends: TripEnds = {
      access: start.access.stops,
      egress: end.access.stops,
      walkAll: onFoot <= LONGEST_WALK_SECONDS ? onFoot : null,
    };
    const journeys = ready.planner.plan(ends, job.leave, job.count);
    await this.#walkPaths(journeys, job.from, job.to);
    return {
      type: 'plan',
      info: { ...ready.info, streets: start.streets && end.streets },
      journeys,
    };
  }
}

function stopAnswer(ready: Prepared, stop: number, from: number): StopAnswer {
  const departures = ready.departures().at(stop, from);
  const { day } = ready.network;
  const routes: StopAnswer['routes'] = {};
  for (const { route } of departures.lines) {
    const info = day.routes[route];
    if (info) routes[route] = { name: info.name, color: info.color, textColor: info.textColor, vehicle: info.kind };
  }
  return { type: 'stop', info: ready.info, stop, departures, routes };
}
