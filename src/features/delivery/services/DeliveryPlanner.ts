import { sphericalDistance } from '../../../shared/geo/geodesy';
import type { LatLon } from '../../../shared/geo/LatLon';
import { RouteError } from '../../../shared/routing/RouteError';
import type { PlannedLeg, RoutePlanner } from '../../../shared/routing/RoutePlanner';
import type { TravelMatrixBuilder } from '../../../shared/routing/TravelMatrixBuilder';
import type { DeliveryJob, DeliveryPlan, DeliveryProgress, LeftOut } from '../domain/DeliveryPlan';
import { type PlanCosts, planCosts } from '../domain/planCosts';
import { planDelivery } from '../domain/planDelivery';
import type { RoutingProblem } from '../domain/RoutingProblem';
import type { RouteTotals, Visit } from '../domain/walkRoute';

/**
 * Stops further than this from the start, in a straight line, are left out: the search is meant for one city or
 * region. It matches the longest leg the drive planner draws, so every leg can be drawn along the roads.
 */
export const MAX_FROM_START_M = 150_000;
/** No drive between two stops within that range takes this long. */
const MAX_LEG_SECONDS = 4 * 3600;

export interface Roads {
  matrix: Pick<TravelMatrixBuilder, 'build'>;
  routes: Pick<RoutePlanner, 'leg'>;
}

/** Lets waiting messages, such as a cancel, arrive between two long steps. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

/** Works out a whole delivery run: road times between all places, the visit order, then the roads to drive. */
export class DeliveryPlanner {
  readonly #roads: Roads;
  readonly #legs = new Map<string, PlannedLeg>();
  /** What the last plan was made from, for working out its costs afterwards. */
  #last: {
    job: string;
    travel: RoutingProblem['travel'];
    excluded: Map<number, LeftOut>;
    plan: { totals: RouteTotals; visits: Visit[] };
  } | null = null;

  constructor(roads: Roads) {
    this.#roads = roads;
  }

  async plan(
    { start, stops, settings }: DeliveryJob,
    signal: AbortSignal,
    onProgress: (progress: DeliveryProgress) => void,
  ): Promise<DeliveryPlan> {
    const excluded = new Map<number, LeftOut>();
    // Places searched: the start and every stop near enough.
    const near = stops.flatMap(({ point }, stop) => {
      if (sphericalDistance(start, point) <= MAX_FROM_START_M) return [stop];
      excluded.set(stop, 'tooFar');
      return [];
    });
    const places = [start, ...near.map((stop) => stops[stop]!.point)];

    onProgress({ phase: 'roads', done: 0, total: places.length });
    const { travel, unroutable } = await this.#roads.matrix.build(places, {
      maxSeconds: MAX_LEG_SECONDS,
      signal,
      onRow: (done, total) => {
        onProgress({ phase: 'roads', done, total });
        return breathe();
      },
    });
    if (unroutable.includes(0)) {
      throw new RouteError('The start is too far from any road. Move it closer to one.');
    }
    for (const place of unroutable) excluded.set(near[place - 1]!, 'noRoad');

    onProgress({ phase: 'order', done: 0, total: 1 });
    await breathe();
    signal.throwIfAborted();
    // The matrix covers only the near stops; spread it back over the job's numbering.
    const row = new Map([[0, 0], ...near.map((stop, i) => [stop + 1, i + 1] as const)]);
    const all = [start, ...stops.map(({ point }) => point)];
    const full = all.map((_, from) => all.map((__, to) => travel[row.get(from) ?? -1]?.[row.get(to) ?? -1] ?? null));
    const { path, ...plan } = planDelivery(stops, full, settings, excluded);

    const legs: PlannedLeg[] = [];
    for (let i = 1; i < path.length; i++) {
      onProgress({ phase: 'drawing', done: i - 1, total: path.length - 1 });
      const [from, to] = [path[i - 1]!, path[i]!];
      legs.push(await this.#leg(all[from]!, all[to]!, full[from]![to] ?? null, signal));
      await breathe();
      signal.throwIfAborted();
    }
    this.#last = { job: JSON.stringify({ start, stops, settings }), travel: full, excluded, plan };
    return { ...plan, legs };
  }

  /** What the rules and priorities of the job last planned cost. */
  costs(job: DeliveryJob): PlanCosts {
    const last = this.#last;
    if (!last || last.job !== JSON.stringify({ start: job.start, stops: job.stops, settings: job.settings })) {
      return { rules: null, priority: null };
    }
    return planCosts(job.stops, last.travel, job.settings, last.excluded, last.plan);
  }

  /** The road between two places. If only the detailed search fails, a straight line stands in for it. */
  async #leg(
    from: LatLon,
    to: LatLon,
    travel: { seconds: number; metres: number } | null,
    signal: AbortSignal,
  ): Promise<PlannedLeg> {
    const key = `${from.lat},${from.lon}>${to.lat},${to.lon}`;
    const known = this.#legs.get(key);
    if (known) return known;
    try {
      const leg = await this.#roads.routes.leg(from, to, 'drive', signal);
      this.#legs.set(key, leg);
      return leg;
    } catch (error) {
      if (!(error instanceof RouteError)) throw error;
      return { line: [from, to], seconds: travel?.seconds ?? 0, metres: travel?.metres ?? 0 };
    }
  }
}
