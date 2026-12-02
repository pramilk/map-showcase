import { type ClientWorker, WorkerClient } from '../../../shared/workers/WorkerClient';
import type { TransitAnswer, TransitJob, TransitProgress, TransitRequest } from './transitMessages';

type Request = Omit<TransitRequest, 'id'>;

export type TransitWorker = ClientWorker<Request, TransitProgress, TransitAnswer>;

export interface TransitSearch {
  run(job: TransitJob, signal: AbortSignal, onLoading: () => void): Promise<TransitAnswer>;
}

/** Transit searches made by their worker. */
export class TransitClient implements TransitSearch {
  readonly #client: WorkerClient<Request, TransitProgress, TransitAnswer>;

  constructor(create: () => TransitWorker) {
    this.#client = new WorkerClient(create, {
      crashed: 'The search stopped unexpectedly. Try again.',
      sendCancel: true,
    });
  }

  run(job: TransitJob, signal: AbortSignal, onLoading: () => void): Promise<TransitAnswer> {
    return this.#client.request(() => ({ job }), signal, onLoading);
  }
}

/** The search used by the page. The worker starts when the first search is asked for. */
export const browserTransitSearch = new TransitClient(
  () =>
    new Worker(new URL('../workers/transit.worker.ts', import.meta.url), {
      type: 'module',
    }) as unknown as TransitWorker,
);
