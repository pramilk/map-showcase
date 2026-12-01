import { describe, expect, it, vi } from 'vitest';
import { RouteError } from './RouteError';
import { RoutingService } from './RoutingService';
import type { RouteReply } from './routeMessages';

const points = [
  { lat: 0, lon: 0 },
  { lat: 0, lon: 1 },
  { lat: 0, lon: 2 },
];
const leg = { line: [], metres: 1, seconds: 2 };
const request = { id: 7, archiveUrl: 'u', mode: 'walk' as const, points };

async function run(service: RoutingService) {
  const replies: RouteReply[] = [];
  await service.handle(request, (reply) => replies.push(reply));
  return replies;
}

describe('RoutingService', () => {
  it('plans each leg once and reports progress', async () => {
    const plan = vi.fn(async () => leg);
    const factory = vi.fn(() => ({ leg: plan }));
    const service = new RoutingService(factory);
    const replies = await run(service);
    expect(replies.map((reply) => reply.type)).toEqual(['progress', 'progress', 'done']);
    await run(service);
    expect(plan).toHaveBeenCalledTimes(2);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('passes on a route message and hides other errors behind a plain one', async () => {
    const failing = (error: Error) => new RoutingService(() => ({ leg: () => Promise.reject(error) }));
    expect((await run(failing(new RouteError('No way.')))).at(-1)).toMatchObject({ message: 'No way.' });
    expect((await run(failing(new Error('HTTP 500')))).at(-1)).toMatchObject({
      message: expect.stringContaining('road data could not load'),
    });
  });
});
