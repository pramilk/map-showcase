import { describe, expect, it, vi } from 'vitest';
import { geocode, parseCensus } from './geocode';

const answer = {
  result: {
    addressMatches: [
      { matchedAddress: '4600 SILVER HILL RD, WASHINGTON, DC, 20233', coordinates: { x: -76.9, y: 38.8 } },
      { matchedAddress: 'bad' },
      null,
    ],
  },
};
const post = (body: unknown, headers: Record<string, string> = { 'sec-fetch-site': 'same-origin' }) =>
  new Request('https://site.test/api/geocode', { method: 'POST', headers, body: JSON.stringify(body) });
const send = vi.fn(async (_url: string | URL | Request) => new Response(JSON.stringify(answer)));

describe('geocode', () => {
  it('reads the matches and ignores what is not shaped right', () => {
    expect(parseCensus(answer)).toEqual([
      { address: '4600 SILVER HILL RD, WASHINGTON, DC, 20233', lat: 38.8, lon: -76.9 },
    ]);
    expect(parseCensus({})).toEqual([]);
    expect(parseCensus(null)).toEqual([]);
  });

  it('asks the Census Bureau and keeps nothing', async () => {
    const response = await geocode(post({ address: ' 4600 Silver Hill Rd ' }), send as typeof fetch);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(((await response.json()) as { matches: unknown[] }).matches).toHaveLength(1);
    expect(String(send.mock.calls[0]?.[0])).toContain('address=4600+Silver+Hill+Rd&');
  });

  it('refuses other methods, other sites and bad input', async () => {
    expect((await geocode(new Request('https://site.test/api/geocode'))).status).toBe(405);
    expect((await geocode(post({ address: 'x' }, {}))).status).toBe(403);
    expect((await geocode(post({ address: ' ' }))).status).toBe(400);
    expect((await geocode(post({ address: 'x'.repeat(201) }))).status).toBe(400);
    expect((await geocode(post('nonsense'))).status).toBe(400);
  });

  it('asks Bing Maps instead when it has a key, for one match', async () => {
    const found = {
      resourceSets: [{ resources: [{ name: '1 Main St, Seattle', point: { coordinates: [47.6, -122.3] } }] }],
    };
    const bing = vi.fn(async (_url: string | URL | Request) => new Response(JSON.stringify(found)));
    const response = await geocode(post({ address: '1 Main St' }), bing as typeof fetch, 'SECRET');
    expect(((await response.json()) as { matches: unknown[] }).matches).toEqual([
      { address: '1 Main St, Seattle', lat: 47.6, lon: -122.3 },
    ]);
    const asked = String(bing.mock.calls[0]?.[0]);
    expect(asked).toContain('dev.virtualearth.net/REST/v1/Locations?');
    expect(asked).toContain('maxResults=1');
    const empty = async () => new Response(JSON.stringify({ resourceSets: [{ resources: [] }] }));
    const none = await geocode(post({ address: 'zzz' }), empty as typeof fetch, 'SECRET');
    expect(((await none.json()) as { matches: unknown[] }).matches).toEqual([]);
  });

  it('refuses another site, and a visitor over the limit', async () => {
    const elsewhere = { 'sec-fetch-site': 'same-origin', origin: 'https://elsewhere.test' };
    expect((await geocode(post({ address: 'x' }, elsewhere), send as typeof fetch, 'k')).status).toBe(403);
    const limiter = { limit: vi.fn(async () => ({ success: false })) };
    expect((await geocode(post({ address: 'x' }), send as typeof fetch, 'k', limiter)).status).toBe(429);
  });

  it('says when the service fails', async () => {
    const down = async () => new Response('', { status: 500 });
    expect((await geocode(post({ address: 'x' }), down as typeof fetch)).status).toBe(502);
    const broken = () => Promise.reject(new Error('offline'));
    expect((await geocode(post({ address: 'x' }), broken as typeof fetch)).status).toBe(502);
  });
});
