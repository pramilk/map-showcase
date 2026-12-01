import { RouteError } from '../../../shared/routing/RouteError';
import type { DeliveryMessage, DeliveryReply } from './deliveryMessages';
import type { DeliveryPlanner } from './DeliveryPlanner';

const FAILED = 'The route could not be planned. Check your connection and try again.';

type Planner = Pick<DeliveryPlanner, 'plan' | 'costs'>;

/** What the delivery worker does with each message. What was found for earlier requests is reused. */
export class DeliveryService {
  readonly #create: (archiveUrl: string) => Planner;
  readonly #planners = new Map<string, Planner>();
  readonly #running = new Map<number, AbortController>();

  constructor(create: (archiveUrl: string) => Planner) {
    this.#create = create;
  }

  async handle(message: DeliveryMessage, reply: (message: DeliveryReply) => void): Promise<void> {
    if ('type' in message) {
      this.#running.get(message.id)?.abort();
      return;
    }
    const { id, archiveUrl, job, want } = message;
    let planner = this.#planners.get(archiveUrl);
    if (!planner) {
      planner = this.#create(archiveUrl);
      this.#planners.set(archiveUrl, planner);
    }
    const controller = new AbortController();
    this.#running.set(id, controller);
    try {
      const result =
        want === 'costs'
          ? planner.costs(job)
          : await planner.plan(job, controller.signal, (progress) => reply({ id, type: 'progress', progress }));
      reply({ id, type: 'done', result });
    } catch (error) {
      // A cancelled request is answered too, so the page knows the worker is free again.
      reply({ id, type: 'failed', message: error instanceof RouteError ? error.message : FAILED });
    } finally {
      this.#running.delete(id);
    }
  }
}
