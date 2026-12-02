// What the transit worker does with each message. A day's timetable is downloaded and made ready once, then kept, so
// every later search on it, such as each step of dragging the start, takes only milliseconds.
//
// The walks at either end follow the streets, on the site's routing graph, when it can be reached; otherwise they are
// straight lines made longer, and the answer says which.

import type { Feature, Polygon } from 'geojson';
import type { Place } from '../domain/ConnectionScan';
import { hexKey } from '../domain/hexGrid';
import { JourneyPlanner, type TripEnds } from '../domain/journeys';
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

interface Prepared {
  info: TimetableInfo;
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
  readonly #prepared = new Map<string, Promise<Prepared>>();
  readonly #walks = new Map<string, Promise<StreetWalk | null>>();
  readonly #cancelled = new Set<number>();

  constructor(load: TimetableLoader, walker: Walker | null = null) {
    this.#load = load;
    this.#walker = walker;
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
            : { type: 'lines' as const, info: ready.info, lines: ready.lines() };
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
    return {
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
          hi: Math.round(result.worst[i]! / 60),
        },
        geometry: { type: 'Polygon', coordinates: [ready.reach.grid.ring(result.q[i]!, result.r[i]!)] },
      });
    }
    return {
      type: 'reach',
      info: { ...ready.info, streets },
      hexes: { type: 'FeatureCollection', features },
      samples: result.samples,
      nearStop: access.stops.index.length > 0,
    };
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
    return {
      type: 'plan',
      info: { ...ready.info, streets: start.streets && end.streets },
      journeys: ready.planner.plan(ends, job.leave, job.count),
    };
  }
}
