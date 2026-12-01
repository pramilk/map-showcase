import { RouteError } from './RouteError';
import type { PlannedLeg, RoutePlanner } from './RoutePlanner';
import type { RouteReply, RouteRequest } from './routeMessages';

const LOAD_FAILED = 'The road data could not load. Check your connection and try again.';

/** What the routing worker does with one request. Legs already planned are remembered. */
export class RoutingService {
  readonly #planner: (archiveUrl: string) => Pick<RoutePlanner, 'leg'>;
  readonly #planners = new Map<string, Pick<RoutePlanner, 'leg'>>();
  readonly #legs = new Map<string, PlannedLeg>();

  constructor(planner: (archiveUrl: string) => Pick<RoutePlanner, 'leg'>) {
    this.#planner = planner;
  }

  async handle({ id, archiveUrl, mode, points }: RouteRequest, reply: (message: RouteReply) => void): Promise<void> {
    let planner = this.#planners.get(archiveUrl);
    if (!planner) {
      planner = this.#planner(archiveUrl);
      this.#planners.set(archiveUrl, planner);
    }
    try {
      const legs: PlannedLeg[] = [];
      const total = points.length - 1;
      for (let i = 1; i < points.length; i++) {
        reply({ id, type: 'progress', progress: { done: i - 1, total } });
        const [from, to] = [points[i - 1]!, points[i]!];
        const key = `${mode}:${from.lat},${from.lon}:${to.lat},${to.lon}`;
        const leg = this.#legs.get(key) ?? (await planner.leg(from, to, mode));
        this.#legs.set(key, leg);
        legs.push(leg);
      }
      reply({ id, type: 'done', result: legs });
    } catch (error) {
      reply({ id, type: 'failed', message: error instanceof RouteError ? error.message : LOAD_FAILED });
    }
  }
}
