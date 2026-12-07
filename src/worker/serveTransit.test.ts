import { describe, expect, it, vi } from 'vitest';
import { serveTransit, type TransitBucket } from './serveTransit';

const bucket = (found = true): TransitBucket & { get: ReturnType<typeof vi.fn> } => ({
  get: vi.fn(async () => (found ? { body: new TextEncoder().encode('data').buffer, httpEtag: '"e"' } : null)),
});
const at = (path: string, method = 'GET') => new Request(`https://site.test/data/transit/${path}`, { method });

describe('serving transit timetables', () => {
  it('serves a timetable to keep for good, and the manifest briefly', async () => {
    const timetable = await serveTransit(at('seattle-weekday-20270104-abc.bin.gz'), bucket());
    expect(timetable.status).toBe(200);
    expect(timetable.headers.get('cache-control')).toContain('immutable');
    expect(timetable.headers.get('content-encoding')).toBeNull();
    expect(await timetable.text()).toBe('data');
    const manifest = await serveTransit(at('seattle.json'), bucket());
    expect(manifest.headers.get('cache-control')).toBe('public, max-age=300');
    expect(manifest.headers.get('content-type')).toBe('application/json');
  });

  it('serves a region from its own folder, and keeps its fares for good', async () => {
    const timetable = await serveTransit(at('seattle/weekday-20270104-abc.bin.gz'), bucket());
    expect(timetable.headers.get('cache-control')).toContain('immutable');
    const manifest = await serveTransit(at('seattle/manifest.json'), bucket());
    expect(manifest.headers.get('cache-control')).toBe('public, max-age=300');
    const fares = await serveTransit(at('seattle/fares-0bf5aef353.json'), bucket());
    expect(fares.headers.get('cache-control')).toContain('immutable');
    expect(fares.headers.get('content-type')).toBe('application/json');
  });

  it('refuses other names, other methods and missing files', async () => {
    const store = bucket();
    expect((await serveTransit(at('../secret.txt'), store)).status).toBe(404);
    expect((await serveTransit(at('Seattle.JSON'), store)).status).toBe(404);
    // What the upload keeps for itself is not served, nor is a folder inside a folder.
    expect((await serveTransit(at('seattle/previous.json'), store)).status).toBe(404);
    expect((await serveTransit(at('seattle/walks/manifest.json'), store)).status).toBe(404);
    expect(store.get).not.toHaveBeenCalled();
    expect((await serveTransit(at('seattle.json', 'POST'), store)).status).toBe(405);
    expect((await serveTransit(at('seattle.json'), bucket(false))).status).toBe(404);
    expect((await serveTransit(at('seattle.json'), undefined)).status).toBe(404);
  });

  it('answers from the edge cache, and fills it', async () => {
    const put = vi.fn(async () => {});
    const work: Promise<unknown>[] = [];
    const store = bucket();
    await serveTransit(at('seattle.json'), store, { match: async () => undefined, put }, (job) => work.push(job));
    await Promise.all(work);
    expect(put).toHaveBeenCalledWith('https://site.test/data/transit/seattle.json', expect.any(Response));

    const cached = new Response('cached');
    const answer = await serveTransit(at('seattle.json'), store, { match: async () => cached, put });
    expect(await answer.text()).toBe('cached');
    expect(store.get).toHaveBeenCalledTimes(1);

    // Asked for fresh, it goes past the edge copy.
    const fresh = await serveTransit(at('seattle.json?fresh=1'), store, { match: async () => cached, put });
    expect(await fresh.text()).toBe('data');
    expect(store.get).toHaveBeenCalledTimes(2);
  });
});
