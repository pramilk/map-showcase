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

  it('keeps the worker after a quick cancelled search, and ends it only for a slow one', async () => {
    vi.useFakeTimers();
    const create = vi.fn(fakeWorker);
    const client = new RouteClient(create, () => 'url');
    const cancel = async () => {
      const controller = new AbortController();
      const answer = client.route(points, 'bike', controller.signal, vi.fn());
      controller.abort();
      await expect(answer).rejects.toThrow('abort');
    };
    await cancel();
    const [first] = create.mock.results.map((result) => result.value as RoutingWorker);
    first?.onmessage?.({ data: { id: 1, type: 'done', legs: [] } });
    vi.advanceTimersByTime(10_000);
    expect(first?.terminate).not.toHaveBeenCalled();

    await cancel();
    vi.advanceTimersByTime(10_000);
    expect(first?.terminate).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('ends a broken worker and starts a new one next time', async () => {
    const create = vi.fn(fakeWorker);
    const client = new RouteClient(create, () => 'url');

    const broken = client.route(points, 'bike', new AbortController().signal, vi.fn());
    create.mock.results[0]?.value.onerror();
    await expect(broken).rejects.toThrow('unexpectedly');
    void client.route(points, 'bike', new AbortController().signal, vi.fn());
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
