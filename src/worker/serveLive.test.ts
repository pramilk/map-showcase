import { describe, expect, it, vi } from 'vitest';
import { liveSource, serveLive } from './serveLive';

const at = (path: string, method = 'GET') => new Request(`https://site.test/data/transit/live/${path}`, { method });

describe('serving live feeds', () => {
  it('fetches only the feeds the regions name', () => {
    expect(liveSource('/data/transit/live/seattle/kcm/vehicles.pb')).toBe(
      'https://s3.amazonaws.com/kcm-alerts-realtime-prod/vehiclepositions.pb',
    );
    expect(liveSource('/data/transit/live/seattle/st/trips.pb')).toContain('sound-transit');
    expect(liveSource('/data/transit/live/seattle/kcm/alerts.pb')).toBeNull();
    expect(liveSource('/data/transit/live/seattle/other/trips.pb')).toBeNull();
    expect(liveSource('/data/transit/live/elsewhere/kcm/trips.pb')).toBeNull();
    expect(liveSource('/data/transit/live/seattle/kcm/../../x.pb')).toBeNull();
  });

  it('passes the feed on, kept briefly', async () => {
    const fetcher = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    const answer = await serveLive(at('seattle/kcm/trips.pb'), fetcher);
    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('public, max-age=15');
    expect(new Uint8Array(await answer.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    expect(fetcher).toHaveBeenCalledWith(
      'https://s3.amazonaws.com/kcm-alerts-realtime-prod/tripupdates.pb',
      expect.objectContaining({ cf: expect.objectContaining({ cacheTtl: 15 }) }),
    );
  });

  it('says so when the agency cannot be reached, and is not kept', async () => {
    const down = await serveLive(at('seattle/kcm/trips.pb'), async () => new Response('', { status: 503 }));
    expect(down.status).toBe(502);
    expect(down.headers.get('cache-control')).toBe('no-store');
    const failed = await serveLive(at('seattle/kcm/trips.pb'), async () => {
      throw new Error('offline');
    });
    expect(failed.status).toBe(502);
    expect((await serveLive(at('seattle/kcm/nothing.pb'), vi.fn())).status).toBe(404);
    expect((await serveLive(at('seattle/kcm/trips.pb', 'POST'), vi.fn())).status).toBe(405);
  });
});
