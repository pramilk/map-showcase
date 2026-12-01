import type { LatLon } from '../geo/LatLon';
import type { PlannedLeg } from './RoutePlanner';
import type { RouteReply, RouteRequest } from './routeMessages';
import type { TravelMode } from './travelModes';

/** The part of `Worker` the client uses. */
export interface RoutingWorker {
  postMessage(message: RouteRequest): void;
  onmessage: ((event: { data: RouteReply }) => void) | null;
  onerror: (() => void) | null;
  terminate(): void;
}

export interface Router {
  route(
    points: readonly LatLon[],
    mode: TravelMode,
    signal: AbortSignal,
    onProgress: (done: number, total: number) => void,
  ): Promise<PlannedLeg[]>;
}

/** The page's side of the routing worker. A cancelled search ends the worker, which is the only way to stop it. */
export class RouteClient implements Router {
  readonly #create: () => RoutingWorker;
  readonly #archiveUrl: () => string;
  #worker: RoutingWorker | undefined;
  #nextId = 1;

  constructor(create: () => RoutingWorker, archiveUrl: () => string) {
    this.#create = create;
    this.#archiveUrl = archiveUrl;
  }

  route(
    points: readonly LatLon[],
    mode: TravelMode,
    signal: AbortSignal,
    onProgress: (done: number, total: number) => void,
  ): Promise<PlannedLeg[]> {
    if (signal.aborted) return Promise.reject(signal.reason);
    this.#worker ??= this.#create();
    const worker = this.#worker;
    const id = this.#nextId++;
    return new Promise((resolve, reject) => {
      const stop = () => {
        this.#discard();
        reject(signal.reason);
      };
      const finish = () => signal.removeEventListener('abort', stop);
      signal.addEventListener('abort', stop);
      worker.onmessage = ({ data }) => {
        if (data.id !== id) return;
        if (data.type === 'progress') {
          onProgress(data.done, data.total);
          return;
        }
        finish();
        if (data.type === 'done') resolve(data.legs);
        else reject(new Error(data.message));
      };
      worker.onerror = () => {
        finish();
        this.#discard();
        reject(new Error('Route planning stopped unexpectedly. Try again.'));
      };
      worker.postMessage({ id, archiveUrl: this.#archiveUrl(), mode, points });
    });
  }

  #discard(): void {
    this.#worker?.terminate();
    this.#worker = undefined;
  }
}
