import { describe, expect, it, vi } from 'vitest';
import { ARCHIVE_PATH, ROUTING_ARCHIVE } from '../shared/routing/routingData';
import { type ArchiveBucket, serveArchive } from './serveArchive';

const url = `https://site.test${ARCHIVE_PATH}${ROUTING_ARCHIVE}`;
const object = { body: new ArrayBuffer(4), size: 100, httpEtag: '"abc"' };
const get = vi.fn(async () => object);
const bucket: ArchiveBucket = { get };
const ask = (target: string, range?: string, method = 'GET') =>
  serveArchive(new Request(target, { method, headers: range ? { range } : {} }), bucket);

describe('serveArchive', () => {
  it('returns the requested range with its position in the file', async () => {
    const response = await ask(url, 'bytes=10-13');
    expect(response.status).toBe(206);
    expect(response.headers.get('content-range')).toBe('bytes 10-13/100');
    expect(response.headers.get('etag')).toBe('"abc"');
    expect(get).toHaveBeenCalledWith(ROUTING_ARCHIVE, { range: { offset: 10, length: 4 } });
  });

  it('refuses other files, other methods and anything but a modest range', async () => {
    expect((await ask(`https://site.test${ARCHIVE_PATH}secret.bin`, 'bytes=0-1')).status).toBe(404);
    expect((await ask(url, 'bytes=0-1', 'POST')).status).toBe(405);
    expect((await ask(url)).status).toBe(416);
    expect((await ask(url, 'bytes=5-1')).status).toBe(416);
    expect((await ask(url, 'bytes=0-999999999')).status).toBe(416);
  });

  it('answers a repeated range from the edge cache', async () => {
    const entries = new Map<string, Response>();
    const cache = {
      match: async (key: string) => entries.get(key)?.clone(),
      put: async (key: string, response: Response) => void entries.set(key, response),
    };
    const work: Promise<unknown>[] = [];
    const fetchRange = () =>
      serveArchive(new Request(url, { headers: { range: 'bytes=20-23' } }), bucket, cache, (p) => work.push(p));
    get.mockClear();
    await fetchRange();
    await Promise.all(work);
    const again = await fetchRange();
    expect(again.status).toBe(206);
    expect(again.headers.get('content-range')).toBe('bytes 20-23/100');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('reports a missing object', async () => {
    get.mockResolvedValueOnce(null as never);
    expect((await ask(url, 'bytes=0-1')).status).toBe(404);
  });
});
