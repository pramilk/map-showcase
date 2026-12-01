import { type ClientWorker, WorkerClient } from '../../../shared/workers/WorkerClient';
import type { Reach } from './ReachCalculator';
import type { ReachJob, ReachRequest } from './reachMessages';

type Request = Omit<ReachRequest, 'id'>;

export type ReachWorker = ClientWorker<Request, Reach, Reach[]>;

export interface ReachRouter {
  areas(job: ReachJob, signal: AbortSignal, onArea: (area: Reach) => void): Promise<Reach[]>;
}

/** Travel time areas made by their worker. */
export class ReachClient implements ReachRouter {
  readonly #client: WorkerClient<Request, Reach, Reach[]>;
  readonly #archiveUrl: () => string;

  constructor(create: () => ReachWorker, archiveUrl: () => string) {
    this.#client = new WorkerClient(create, {
      crashed: 'The calculation stopped unexpectedly. Try again.',
      sendCancel: true,
    });
    this.#archiveUrl = archiveUrl;
  }

  areas(job: ReachJob, signal: AbortSignal, onArea: (area: Reach) => void): Promise<Reach[]> {
    return this.#client.request(() => ({ archiveUrl: this.#archiveUrl(), job }), signal, onArea);
  }
}
