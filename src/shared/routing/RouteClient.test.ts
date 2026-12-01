import { describe, expect, it, vi } from 'vitest';
import { RouteClient, type RoutingWorker } from './RouteClient';

const points = [
  { lat: 0, lon: 0 },
  { lat: 1, lon: 1 },
];

describe('RouteClient', () => {
  it('asks the worker for a route and relays its progress and legs', async () => {
    const worker: RoutingWorker = { postMessage: vi.fn(), onmessage: null, onerror: null, terminate: vi.fn() };
    const client = new RouteClient(
      () => worker,
      () => 'url',
    );
    const onProgress = vi.fn();
    const answer = client.route(points, 'walk', new AbortController().signal, onProgress);
    expect(worker.postMessage).toHaveBeenCalledWith({ id: 1, archiveUrl: 'url', mode: 'walk', points });
    worker.onmessage?.({ data: { id: 1, type: 'progress', progress: { done: 0, total: 1 } } });
    worker.onmessage?.({ data: { id: 1, type: 'done', result: [] } });
    expect(await answer).toEqual([]);
    expect(onProgress).toHaveBeenCalledWith(0, 1);
  });
});
