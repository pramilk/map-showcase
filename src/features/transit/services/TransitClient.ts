import { type ClientWorker, WorkerClient } from '../../../shared/workers/WorkerClient';
import type { TransitAnswer, TransitJob, TransitProgress, TransitRequest } from './transitMessages';

type Request = Omit<TransitRequest, 'id'>;

export type TransitWorker = ClientWorker<Request, TransitProgress, TransitAnswer>;

export interface TransitSearch {
  run(job: TransitJob, signal: AbortSignal, onLoading: () => void): Promise<TransitAnswer>;
}

/**
 * Transit searches made by their worker. The worker answers one request at a time, and the page asks several things
 * at once (the reach map and the lines, say), so requests wait their turn here.
 */
export class TransitClient implements TransitSearch {
  readonly #client: WorkerClient<Request, TransitProgress, TransitAnswer>;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(create: () => TransitWorker) {
    this.#client = new WorkerClient(create, {
      crashed: 'The search stopped unexpectedly. Try again.',
      sendCancel: true,
    });
  }

  run(job: TransitJob, signal: AbortSignal, onLoading: () => void): Promise<TransitAnswer> {
    const turn = this.#queue.then(() => this.#client.request(() => ({ job }), signal, onLoading));
    this.#queue = turn.catch(() => {});
    return turn;
  }
}

/** The search used by the page. The worker starts when the first search is asked for. */
export const browserTransitSearch = new TransitClient(
  () =>
    new Worker(new URL('../workers/transit.worker.ts', import.meta.url), {
      type: 'module',
    }) as unknown as TransitWorker,
);
