import { describe, expect, it, vi } from 'vitest';
import { WorkerGeocoder } from './WorkerGeocoder';

describe('WorkerGeocoder', () => {
  it('posts the address and returns the matches', async () => {
    const send = vi.fn(async () => new Response(JSON.stringify({ matches: [{ address: 'A', lat: 1, lon: 2 }] })));
    expect(await new WorkerGeocoder(send as typeof fetch).search('1 Main St')).toEqual([
      { address: 'A', lat: 1, lon: 2 },
    ]);
    expect(send).toHaveBeenCalledWith('/api/geocode', expect.objectContaining({ method: 'POST' }));
  });

  it('fails with a message fit to show', async () => {
    const down = async () => new Response('', { status: 502 });
    await expect(new WorkerGeocoder(down as typeof fetch).search('x')).rejects.toThrow('cannot be looked up');
  });
});
