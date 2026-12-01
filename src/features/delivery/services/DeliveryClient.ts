import { type ClientWorker, WorkerClient } from '../../../shared/workers/WorkerClient';
import type { DeliveryJob, DeliveryPlan, DeliveryProgress } from '../domain/DeliveryPlan';
import type { PlanCosts } from '../domain/planCosts';
import type { DeliveryResult, PlanRequest } from './deliveryMessages';

type Request = Omit<PlanRequest, 'id'>;

export type DeliveryWorker = ClientWorker<Request, DeliveryProgress, DeliveryResult>;

export interface DeliveryRouter {
  plan(job: DeliveryJob, signal: AbortSignal, onProgress: (progress: DeliveryProgress) => void): Promise<DeliveryPlan>;
  /** What the rules of the job just planned cost. */
  costs(job: DeliveryJob, signal: AbortSignal): Promise<PlanCosts>;
}

/** Delivery plans made by the delivery worker. */
export class DeliveryClient implements DeliveryRouter {
  readonly #client: WorkerClient<Request, DeliveryProgress, DeliveryResult>;
  readonly #archiveUrl: () => string;

  constructor(create: () => DeliveryWorker, archiveUrl: () => string) {
    this.#client = new WorkerClient(create, {
      crashed: 'Route planning stopped unexpectedly. Try again.',
      sendCancel: true,
    });
    this.#archiveUrl = archiveUrl;
  }

  plan(job: DeliveryJob, signal: AbortSignal, onProgress: (progress: DeliveryProgress) => void): Promise<DeliveryPlan> {
    return this.#ask('plan', job, signal, onProgress) as Promise<DeliveryPlan>;
  }

  costs(job: DeliveryJob, signal: AbortSignal): Promise<PlanCosts> {
    return this.#ask('costs', job, signal, () => {}) as Promise<PlanCosts>;
  }

  #ask(
    want: Request['want'],
    job: DeliveryJob,
    signal: AbortSignal,
    onProgress: (progress: DeliveryProgress) => void,
  ): Promise<DeliveryResult> {
    return this.#client.request(() => ({ want, archiveUrl: this.#archiveUrl(), job }), signal, onProgress);
  }
}
