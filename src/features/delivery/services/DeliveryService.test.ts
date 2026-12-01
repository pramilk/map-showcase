import { describe, expect, it, vi } from 'vitest';
import { RouteError } from '../../../shared/routing/RouteError';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import { DEFAULT_SETTINGS } from '../domain/DeliverySettings';
import type { DeliveryPlanner } from './DeliveryPlanner';
import { DeliveryService } from './DeliveryService';
import type { DeliveryReply } from './deliveryMessages';

const job = { start: { lat: 0, lon: 0 }, stops: [], settings: DEFAULT_SETTINGS };
const request = { id: 3, want: 'plan' as const, archiveUrl: 'u', job };
const costs = () => ({ rules: null, priority: null });
const result = { visits: [] } as unknown as DeliveryPlan;

async function run(plan: DeliveryPlanner['plan'], service = new DeliveryService(() => ({ plan, costs }))) {
  const replies: DeliveryReply[] = [];
  await service.handle(request, (reply) => replies.push(reply));
  return replies;
}

describe('DeliveryService', () => {
  it('relays progress and the plan, reusing one planner per archive', async () => {
    const create = vi.fn(() => ({
      costs,
      plan: (async (_job, _signal, onProgress) => {
        onProgress({ phase: 'order', done: 0, total: 1 });
        return result;
      }) satisfies DeliveryPlanner['plan'],
    }));
    const service = new DeliveryService(create);
    const replies: DeliveryReply[] = [];
    await service.handle(request, (reply) => replies.push(reply));
    await service.handle(request, (reply) => replies.push(reply));
    expect(replies.map((reply) => reply.type)).toEqual(['progress', 'done', 'progress', 'done']);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('answers a request for costs', async () => {
    const service = new DeliveryService(() => ({ plan: async () => result, costs }));
    const reply = vi.fn();
    await service.handle({ ...request, want: 'costs' }, reply);
    expect(reply).toHaveBeenCalledExactlyOnceWith({ id: 3, type: 'done', result: costs() });
  });

  it('aborts the request a cancel names', async () => {
    let aborted = false;
    const service = new DeliveryService(() => ({
      costs,
      plan: (_job, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            aborted = true;
            reject(signal.reason);
          });
        }),
    }));
    const reply = vi.fn();
    const planning = service.handle(request, reply);
    await service.handle({ id: 3, type: 'cancel' }, reply);
    await planning;
    expect(aborted).toBe(true);
    expect(reply).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'failed' }));
  });

  it('passes on a route message and hides other errors behind a plain one', async () => {
    const failing = (error: Error) => run(() => Promise.reject(error));
    expect((await failing(new RouteError('Move it.'))).at(-1)).toMatchObject({ message: 'Move it.' });
    expect((await failing(new Error('HTTP 500'))).at(-1)).toMatchObject({
      message: expect.stringContaining('could not be planned'),
    });
  });
});
