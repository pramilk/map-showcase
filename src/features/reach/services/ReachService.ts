import { RouteError } from '../../../shared/routing/RouteError';
import type { Reach, ReachCalculator } from './ReachCalculator';
import type { ReachMessage, ReachReply } from './reachMessages';

const FAILED = 'The area could not be calculated. Check your connection and try again.';

type Calculator = Pick<ReachCalculator, 'reach'>;

/** Lets a waiting cancel message arrive between two searches. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

/** What the travel time worker does with each message. Road tiles downloaded are kept for later requests. */
export class ReachService {
  readonly #create: (archiveUrl: string) => Calculator;
  readonly #calculators = new Map<string, Calculator>();
  readonly #running = new Map<number, AbortController>();

  constructor(create: (archiveUrl: string) => Calculator) {
    this.#create = create;
  }

  async handle(message: ReachMessage, reply: (message: ReachReply) => void): Promise<void> {
    if ('type' in message) {
      this.#running.get(message.id)?.abort();
      return;
    }
    const { id, archiveUrl, job } = message;
    let calculator = this.#calculators.get(archiveUrl);
    if (!calculator) {
      calculator = this.#create(archiveUrl);
      this.#calculators.set(archiveUrl, calculator);
    }
    const controller = new AbortController();
    this.#running.set(id, controller);
    try {
      const areas: Reach[] = [];
      for (const mode of job.modes) {
        const minutes = job.minutes / (job.paces?.[mode] ?? 1);
        const area = await calculator.reach(job.origin, mode, minutes, controller.signal);
        areas.push(area);
        reply({ id, type: 'progress', progress: area });
        await breathe();
        controller.signal.throwIfAborted();
      }
      reply({ id, type: 'done', result: areas });
    } catch (error) {
      reply({ id, type: 'failed', message: error instanceof RouteError ? error.message : FAILED });
    } finally {
      this.#running.delete(id);
    }
  }
}
