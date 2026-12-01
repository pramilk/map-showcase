import { describe, expect, it, vi } from 'vitest';
import { RouteClient, type RoutingWorker } from './RouteClient';

function fakeWorker() {
  const worker: RoutingWorker = { postMessage: vi.fn(), onmessage: null, onerror: null, terminate: vi.fn() };
  return worker;
}

const points = [
  { lat: 0, lon: 0 },
  { lat: 1, lon: 1 },
];

describe('RouteClient', () => {
  it('relays progress and the answer, ignoring replies to older requests', async () => {
    const worker = fakeWorker();
    const client = new RouteClient(
      () => worker,
      () => 'url',
    );
    const onProgress = vi.fn();
    const answer = client.route(points, 'walk', new AbortController().signal, onProgress);
    expect(worker.postMessage).toHaveBeenCalledWith({ id: 1, archiveUrl: 'url', mode: 'walk', points });
    worker.onmessage?.({ data: { id: 99, type: 'failed', message: 'old' } });
    worker.onmessage?.({ data: { id: 1, type: 'progress', done: 0, total: 1 } });
    worker.onmessage?.({ data: { id: 1, type: 'done', legs: [] } });
    expect(await answer).toEqual([]);
    expect(onProgress).toHaveBeenCalledWith(0, 1);
  });

  it('ends the worker when cancelled or broken, and starts a new one next time', async () => {
    const create = vi.fn(fakeWorker);
    const client = new RouteClient(create, () => 'url');
    const controller = new AbortController();
    const cancelled = client.route(points, 'bike', controller.signal, vi.fn());
    controller.abort();
    await expect(cancelled).rejects.toThrow('abort');

    const broken = client.route(points, 'bike', new AbortController().signal, vi.fn());
    create.mock.results[1]?.value.onerror();
    await expect(broken).rejects.toThrow('unexpectedly');
    expect(create).toHaveBeenCalledTimes(2);
    await expect(client.route(points, 'bike', AbortSignal.abort(), vi.fn())).rejects.toThrow('abort');
  });

  it('reports a failed route', async () => {
    const worker = fakeWorker();
    const client = new RouteClient(
      () => worker,
      () => 'url',
    );
    const answer = client.route(points, 'drive', new AbortController().signal, vi.fn());
    worker.onmessage?.({ data: { id: 1, type: 'failed', message: 'No way.' } });
    await expect(answer).rejects.toThrow('No way.');
  });
});
