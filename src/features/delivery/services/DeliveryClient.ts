import { type ClientWorker, WorkerClient } from '../../../shared/workers/WorkerClient';
import type { DeliveryJob, DeliveryPlan, DeliveryProgress } from '../domain/DeliveryPlan';
import type { PlanRequest } from './deliveryMessages';

type Request = Omit<PlanRequest, 'id'>;

export type DeliveryWorker = ClientWorker<Request, DeliveryProgress, DeliveryPlan>;

export interface DeliveryRouter {
  plan(job: DeliveryJob, signal: AbortSignal, onProgress: (progress: DeliveryProgress) => void): Promise<DeliveryPlan>;
}

/** Delivery plans made by the delivery worker. */
export class DeliveryClient implements DeliveryRouter {
  readonly #client: WorkerClient<Request, DeliveryProgress, DeliveryPlan>;
  readonly #archiveUrl: () => string;

  constructor(create: () => DeliveryWorker, archiveUrl: () => string) {
    this.#client = new WorkerClient(create, {
      crashed: 'Route planning stopped unexpectedly. Try again.',
      sendCancel: true,
    });
    this.#archiveUrl = archiveUrl;
  }

  plan(job: DeliveryJob, signal: AbortSignal, onProgress: (progress: DeliveryProgress) => void): Promise<DeliveryPlan> {
    return this.#client.request(() => ({ archiveUrl: this.#archiveUrl(), job }), signal, onProgress);
  }
}
