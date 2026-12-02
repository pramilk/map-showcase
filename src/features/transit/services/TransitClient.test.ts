import { describe, expect, it } from 'vitest';
import { TransitClient, type TransitWorker } from './TransitClient';
import type { TransitAnswer, TransitJob } from './transitMessages';

/** A worker that answers each request a moment later, with the kind of job it was. */
function fakeWorker(): TransitWorker {
  const worker: TransitWorker = {
    onmessage: null,
    onerror: null,
    terminate: () => {},
    postMessage(message) {
      if ('type' in message) return;
      const { id, job } = message as { id: number; job: TransitJob };
      setTimeout(() =>
        worker.onmessage?.({ data: { id, type: 'done', result: { type: job.type } as unknown as TransitAnswer } }),
      );
    },
  };
  return worker;
}

describe('TransitClient', () => {
  it('answers requests made at the same time, each with its own answer', async () => {
    const client = new TransitClient(fakeWorker);
    const signal = new AbortController().signal;
    const lines = client.run({ type: 'lines', region: 'r', kind: 'weekday' }, signal, () => {});
    const reach = client.run(
      {
        type: 'reach',
        region: 'r',
        kind: 'weekday',
        origin: { lat: 0, lon: 0 },
        leave: 0,
        windowMinutes: 0,
        maxMinutes: 15,
      },
      signal,
      () => {},
    );
    expect((await lines).type).toBe('lines');
    expect((await reach).type).toBe('reach');
  });

  it('goes on after a request is cancelled while waiting', async () => {
    const client = new TransitClient(fakeWorker);
    const cancelled = new AbortController();
    const first = client.run({ type: 'lines', region: 'r', kind: 'weekday' }, new AbortController().signal, () => {});
    const waiting = client.run({ type: 'lines', region: 'r', kind: 'sunday' }, cancelled.signal, () => {});
    cancelled.abort();
    const after = client.run({ type: 'lines', region: 'r', kind: 'saturday' }, new AbortController().signal, () => {});
    await first;
    await expect(waiting).rejects.toBeDefined();
    expect((await after).type).toBe('lines');
  });
});
