import type { LatLon } from '../geo/LatLon';
import { type ClientWorker, WorkerClient } from '../workers/WorkerClient';
import type { PlannedLeg } from './RoutePlanner';
import type { RouteProgress, RouteRequest } from './routeMessages';
import type { TravelMode } from './travelModes';

export type RoutingWorker = ClientWorker<RouteRequest, RouteProgress, PlannedLeg[]>;

export interface Router {
  route(
    points: readonly LatLon[],
    mode: TravelMode,
    signal: AbortSignal,
    onProgress: (done: number, total: number) => void,
  ): Promise<PlannedLeg[]>;
}

/** Routes found by the routing worker. */
export class RouteClient implements Router {
  readonly #client: WorkerClient<Omit<RouteRequest, 'id'>, RouteProgress, PlannedLeg[]>;
  readonly #archiveUrl: () => string;

  constructor(create: () => RoutingWorker, archiveUrl: () => string) {
    this.#client = new WorkerClient(
      create as () => ClientWorker<Omit<RouteRequest, 'id'>, RouteProgress, PlannedLeg[]>,
      {
        crashed: 'Route planning stopped unexpectedly. Try again.',
      },
    );
    this.#archiveUrl = archiveUrl;
  }

  route(
    points: readonly LatLon[],
    mode: TravelMode,
    signal: AbortSignal,
    onProgress: (done: number, total: number) => void,
  ): Promise<PlannedLeg[]> {
    return this.#client.request(
      () => ({ archiveUrl: this.#archiveUrl(), mode, points }),
      signal,
      ({ done, total }) => onProgress(done, total),
    );
  }
}
