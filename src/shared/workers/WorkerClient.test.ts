import { describe, expect, it, vi } from 'vitest';
import { type ClientWorker, WorkerClient, type WorkerClientOptions } from './WorkerClient';

type Worker = ClientWorker<{ ask: string }, string, number>;

function setUp(options: Partial<WorkerClientOptions> = {}) {
  const create = vi.fn((): Worker => ({ postMessage: vi.fn(), onmessage: null, onerror: null, terminate: vi.fn() }));
  const client = new WorkerClient(create, { crashed: 'It stopped.', ...options });
  const worker = () => create.mock.results.at(-1)?.value as Worker;
  const ask = (signal = new AbortController().signal, onProgress = vi.fn()) =>
    client.request(() => ({ ask: 'x' }), signal, onProgress);
  return { create, worker, ask };
}

describe('WorkerClient', () => {
  it('relays progress and the answer, ignoring replies to older requests', async () => {
    const { worker, ask } = setUp();
    const onProgress = vi.fn();
    const answer = ask(undefined, onProgress);
    expect(worker().postMessage).toHaveBeenCalledWith({ id: 1, ask: 'x' });
    worker().onmessage?.({ data: { id: 99, type: 'failed', message: 'old' } });
    worker().onmessage?.({ data: { id: 1, type: 'progress', progress: 'half' } });
    worker().onmessage?.({ data: { id: 1, type: 'done', result: 42 } });
    expect(await answer).toBe(42);
    expect(onProgress).toHaveBeenCalledWith('half');
  });

  it('keeps the worker after a quick cancel, and ends it only for a slow one', async () => {
    vi.useFakeTimers();
    const { worker, ask } = setUp();
    const cancel = async () => {
      const controller = new AbortController();
      const answer = ask(controller.signal);
      controller.abort();
      await expect(answer).rejects.toThrow('abort');
    };
    await cancel();
    const first = worker();
    first.onmessage?.({ data: { id: 1, type: 'done', result: 0 } });
    vi.advanceTimersByTime(10_000);
    expect(first.terminate).not.toHaveBeenCalled();
    expect(first.postMessage).toHaveBeenCalledTimes(1);

    await cancel();
    vi.advanceTimersByTime(10_000);
    expect(first.terminate).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('tells a worker that can stop part way', async () => {
    const { worker, ask } = setUp({ sendCancel: true });
    const controller = new AbortController();
    const answer = ask(controller.signal);
    controller.abort();
    await expect(answer).rejects.toThrow('abort');
    expect(worker().postMessage).toHaveBeenLastCalledWith({ id: 1, type: 'cancel' });
    worker().onmessage?.({ data: { id: 1, type: 'failed', message: '' } });
  });

  it('ends a broken worker and starts a new one next time', async () => {
    const { create, worker, ask } = setUp();
    const broken = ask();
    worker().onerror?.();
    await expect(broken).rejects.toThrow('It stopped.');
    void ask();
    expect(create).toHaveBeenCalledTimes(2);
    await expect(ask(AbortSignal.abort())).rejects.toThrow('abort');
  });

  it('reports a failed request', async () => {
    const { worker, ask } = setUp();
    const answer = ask();
    worker().onmessage?.({ data: { id: 1, type: 'failed', message: 'No way.' } });
    await expect(answer).rejects.toThrow('No way.');
  });
});
