import { describe, expect, it, vi } from 'vitest';
import { WorkerReverser } from './Reverser';

describe('WorkerReverser', () => {
  it('asks the Worker with the position in the body, not the address line', async () => {
    const send = vi.fn(async () => new Response(JSON.stringify({ address: '1 Main St, Ames, IA 50010' })));
    expect(await new WorkerReverser(send as typeof fetch).addressAt({ lat: 42, lon: -93 })).toBe(
      '1 Main St, Ames, IA 50010',
    );
    expect(send).toHaveBeenCalledWith(
      '/api/reverse',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ lat: 42, lon: -93 }) }),
    );
  });

  it('gives nothing, rather than an error, when there is no address or the service fails', async () => {
    const none = vi.fn(async () => new Response(JSON.stringify({ address: null })));
    expect(await new WorkerReverser(none as typeof fetch).addressAt({ lat: 0, lon: 0 })).toBeNull();
    const down = vi.fn(async () => new Response('', { status: 502 }));
    expect(await new WorkerReverser(down as typeof fetch).addressAt({ lat: 0, lon: 0 })).toBeNull();
    const broken = () => Promise.reject(new Error('offline'));
    expect(await new WorkerReverser(broken as typeof fetch).addressAt({ lat: 0, lon: 0 })).toBeNull();
  });

  it('stops asking once the site says it has no key', async () => {
    const send = vi.fn(async () => new Response('', { status: 503 }));
    const reverser = new WorkerReverser(send as typeof fetch);
    await reverser.addressAt({ lat: 1, lon: 1 });
    await reverser.addressAt({ lat: 2, lon: 2 });
    expect(send).toHaveBeenCalledTimes(1);
  });
});
