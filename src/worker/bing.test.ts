import { describe, expect, it, vi } from 'vitest';
import {
  abbreviateState,
  addressAt,
  biasParameters,
  parseAddressAt,
  parseLocation,
  parseSuggestions,
  suggest,
  tidyAddress,
} from './bing';

const answer = {
  resourceSets: [
    {
      resources: [
        {
          value: [
            { __type: 'Address', address: { formattedAddress: '1 Main St, Seattle, WA 98101' } },
            { __type: 'Place', name: 'Space Needle', address: { formattedAddress: 'Seattle, WA' } },
            { __type: 'Place', name: 'Seattle', address: { formattedAddress: 'Seattle, WA' } },
            { __type: 'LocalBusiness', name: 'A Cafe', address: { formattedAddress: '2 Main St, Seattle, WA' } },
            { __type: 'Address', address: { formattedAddress: '1 Main St, Seattle, WA 98101' } },
            { __type: 'Address' },
            null,
          ],
        },
      ],
    },
  ],
};

const post = (body: unknown, headers: Record<string, string> = { 'sec-fetch-site': 'same-origin' }) =>
  new Request('https://site.test/api/suggest', { method: 'POST', headers, body: JSON.stringify(body) });
const send = vi.fn(async (_url: string | URL | Request) => new Response(JSON.stringify(answer)));

describe('parseSuggestions', () => {
  it('keeps addresses and places, written in full and once, and leaves out businesses and bad entries', () => {
    expect(parseSuggestions(answer)).toEqual([
      { text: '1 Main St, Seattle, WA 98101' },
      { text: 'Space Needle, Seattle, WA' },
      { text: 'Seattle, WA' },
    ]);
    expect(parseSuggestions({})).toEqual([]);
    expect(parseSuggestions(null)).toEqual([]);
  });
});

describe('abbreviateState', () => {
  it('writes the state at the end as two letters, with its zip code', () => {
    expect(abbreviateState('22546 FF Rd, Brownell, Kansas 67521')).toBe('22546 FF Rd, Brownell, KS 67521');
    expect(abbreviateState('Space Needle, Seattle, Washington')).toBe('Space Needle, Seattle, WA');
    expect(abbreviateState('1 A St, Washington, Pennsylvania 15301-1234')).toBe('1 A St, Washington, PA 15301-1234');
  });

  it('leaves alone what is not a state at the end', () => {
    expect(abbreviateState('1 Main St, Seattle, WA 98101')).toBe('1 Main St, Seattle, WA 98101');
    expect(abbreviateState('10 Washington, Springfield')).toBe('10 Washington, Springfield');
    expect(abbreviateState('Kansas')).toBe('Kansas');
    expect(abbreviateState('1 Rue X, Paris, France')).toBe('1 Rue X, Paris, France');
  });
});

describe('tidyAddress', () => {
  it('leaves out the country and the zip code extension, and writes the state as two letters', () => {
    expect(tidyAddress('7102 30th Ave SW, Seattle, WA 98126-5101, United States')).toBe(
      '7102 30th Ave SW, Seattle, WA 98126',
    );
    expect(tidyAddress('1 A St, Washington, Pennsylvania 15301-1234')).toBe('1 A St, Washington, PA 15301');
    expect(tidyAddress('1 Main St, Ames, IA 50010')).toBe('1 Main St, Ames, IA 50010');
    expect(tidyAddress('1 Main St, Ames, Iowa 50010, United States of America')).toBe('1 Main St, Ames, IA 50010');
    expect(tidyAddress('1 Main St, Ames, IA 50010, USA')).toBe('1 Main St, Ames, IA 50010');
    expect(tidyAddress('1 Main St, Ames, IA 50010')).toBe('1 Main St, Ames, IA 50010');
  });
});

describe('parseLocation', () => {
  it('reads the position of the first match', () => {
    const found = { resourceSets: [{ resources: [{ name: '1 Main St', point: { coordinates: [47.6, -122.3] } }] }] };
    expect(parseLocation(found)).toEqual({ address: '1 Main St', lat: 47.6, lon: -122.3 });
    const both = {
      resourceSets: [
        {
          resources: [
            {
              name: '1 Main St',
              point: { coordinates: [47.6, -122.3] },
              geocodePoints: [
                { coordinates: [47.6, -122.3], calculationMethod: 'Rooftop', usageTypes: ['Display'] },
                { coordinates: [47.59, -122.31], calculationMethod: 'Rooftop', usageTypes: ['Route'] },
              ],
            },
          ],
        },
      ],
    };
    // The rooftop, even where Bing also gives a point on the road for routing.
    expect(parseLocation(both)).toEqual({ address: '1 Main St', lat: 47.6, lon: -122.3 });
    expect(parseLocation({ resourceSets: [{ resources: [] }] })).toBeUndefined();
    expect(parseLocation(null)).toBeUndefined();
  });
});

describe('biasParameters', () => {
  it('gives the map as a box, north-west corner first, and the visitor to about a kilometre', () => {
    expect(
      biasParameters({
        view: { north: 47.7123, south: 47.5012, east: -122.2412, west: -122.4488 },
        location: { lat: 47.60621, lon: -122.33207 },
      }),
    ).toEqual({ userMapView: '47.50,-122.45,47.71,-122.24', userLocation: '47.61,-122.33,5000' });
  });

  it('leaves out whatever is missing, upside down, across the date line or not numbers', () => {
    expect(biasParameters(undefined)).toEqual({});
    expect(biasParameters({ view: { north: 1, south: 2, east: 3, west: 2 } })).toEqual({});
    expect(biasParameters({ view: { north: 10, south: 0, east: -170, west: 170 } })).toEqual({});
    expect(biasParameters({ view: { north: 'a', south: 0, east: 1, west: 0 }, location: { lat: 95, lon: 0 } })).toEqual(
      {},
    );
  });
});

describe('parseAddressAt', () => {
  it('reads the street address, with the state as two letters', () => {
    const found = { resourceSets: [{ resources: [{ name: '400 Broad St, Seattle, Washington 98109' }] }] };
    expect(parseAddressAt(found)).toBe('400 Broad St, Seattle, WA 98109');
    const formatted = {
      resourceSets: [{ resources: [{ address: { formattedAddress: '1 Main St, Ames, IA 50010' } }] }],
    };
    expect(parseAddressAt(formatted)).toBe('1 Main St, Ames, IA 50010');
    const withCountry = {
      resourceSets: [{ resources: [{ name: '7102 30th Ave SW, Seattle, WA 98126, United States' }] }],
    };
    expect(parseAddressAt(withCountry)).toBe('7102 30th Ave SW, Seattle, WA 98126');
    expect(parseAddressAt({ resourceSets: [{ resources: [] }] })).toBeUndefined();
    expect(parseAddressAt(null)).toBeUndefined();
  });
});

describe('addressAt', () => {
  const at = (body: unknown, headers: Record<string, string> = { 'sec-fetch-site': 'same-origin' }) =>
    new Request('https://site.test/api/reverse', { method: 'POST', headers, body: JSON.stringify(body) });
  const found = { resourceSets: [{ resources: [{ name: '400 Broad St, Seattle, WA 98109' }] }] };
  const bing = vi.fn(async (_url: string | URL | Request) => new Response(JSON.stringify(found)));

  it('asks Bing for the street address at a position, and sends back only the address', async () => {
    const response = await addressAt(at({ lat: 47.62, lon: -122.349 }), 'SECRET', undefined, bing as typeof fetch);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({ address: '400 Broad St, Seattle, WA 98109' });
    expect(body).not.toContain('SECRET');
    const asked = String(bing.mock.calls[0]?.[0]);
    expect(asked).toContain('/Locations/47.620000,-122.349000?');
    expect(asked).toContain('includeEntityTypes=Address');
  });

  it('says there is no address, rather than failing, where Bing knows of none', async () => {
    const none = async () => new Response(JSON.stringify({ resourceSets: [{ resources: [] }] }));
    const response = await addressAt(at({ lat: 0, lon: 0 }), 'k', undefined, none as typeof fetch);
    expect(await response.json()).toEqual({ address: null });
  });

  it('is only for this site, and only for a real position', async () => {
    const ask = (request: Request) => addressAt(request, 'k', undefined, bing as typeof fetch);
    expect((await ask(new Request('https://site.test/api/reverse'))).status).toBe(405);
    expect((await ask(at({ lat: 1, lon: 1 }, {}))).status).toBe(403);
    expect((await ask(at({ lat: 91, lon: 0 }))).status).toBe(400);
    expect((await ask(at({ lat: 'x', lon: 0 }))).status).toBe(400);
    expect((await ask(at('nonsense'))).status).toBe(400);
  });

  it('says it is not set up without a key, and when Bing fails', async () => {
    expect((await addressAt(at({ lat: 1, lon: 1 }), undefined, undefined, bing as typeof fetch)).status).toBe(503);
    const down = async () => new Response('', { status: 500 });
    expect((await addressAt(at({ lat: 1, lon: 1 }), 'k', undefined, down as typeof fetch)).status).toBe(502);
    const limiter = { limit: vi.fn(async () => ({ success: false })) };
    expect((await addressAt(at({ lat: 1, lon: 1 }), 'k', limiter, bing as typeof fetch)).status).toBe(429);
  });
});

describe('suggest', () => {
  it('tells Bing where the visitor is looking', async () => {
    const hint = { view: { north: 48, south: 47, east: -122, west: -123 } };
    await suggest(post({ query: 'abc', hint }), 'k', undefined, send as typeof fetch);
    expect(String(send.mock.calls.at(-1)?.[0])).toContain('userMapView=47.00%2C-123.00%2C48.00%2C-122.00');
  });

  it('tries again without the hint when Bing will not take it, rather than failing', async () => {
    const hint = { view: { north: 48, south: 47, east: -122, west: -123 } };
    const fussy = vi.fn(async (url: string | URL | Request) =>
      String(url).includes('userMapView') ? new Response('', { status: 400 }) : new Response(JSON.stringify(answer)),
    );
    const response = await suggest(post({ query: 'abc', hint }), 'k', undefined, fussy as typeof fetch);
    expect(response.status).toBe(200);
    expect(fussy).toHaveBeenCalledTimes(2);
  });

  it('asks Bing for addresses and places only, keeps nothing, and never shows the key', async () => {
    const response = await suggest(post({ query: ' 1 main ' }), 'SECRET', undefined, send as typeof fetch);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const body = await response.text();
    expect(JSON.parse(body).suggestions).toHaveLength(3);
    expect(body).not.toContain('SECRET');
    const asked = String(send.mock.calls.at(-1)?.[0]);
    expect(asked).toContain('/Autosuggest?');
    expect(asked).toContain('includeEntityTypes=Address%2CPlace');
    expect(asked).toContain('query=1+main&');
  });

  it('is only for this site, and only for a real question', async () => {
    const ask = (request: Request) => suggest(request, 'k', undefined, send as typeof fetch);
    expect((await ask(new Request('https://site.test/api/suggest'))).status).toBe(405);
    expect((await ask(post({ query: 'x' }, {}))).status).toBe(403);
    expect((await ask(post({ query: 'x' }, { 'sec-fetch-site': 'cross-site' }))).status).toBe(403);
    const otherOrigin = { 'sec-fetch-site': 'same-origin', origin: 'https://elsewhere.test' };
    expect((await ask(post({ query: 'x' }, otherOrigin))).status).toBe(403);
    const sameOrigin = { 'sec-fetch-site': 'same-origin', origin: 'https://site.test' };
    expect((await ask(post({ query: 'x' }, sameOrigin))).status).toBe(200);
    expect((await ask(post({ query: ' ' }))).status).toBe(400);
    expect((await ask(post({ query: 'x'.repeat(201) }))).status).toBe(400);
    expect((await ask(post('nonsense'))).status).toBe(400);
  });

  it('says it is not set up when there is no key, without calling Bing', async () => {
    const asked = vi.fn();
    expect((await suggest(post({ query: 'abc' }), undefined, undefined, asked as unknown as typeof fetch)).status).toBe(
      503,
    );
    expect(asked).not.toHaveBeenCalled();
  });

  it('stops a visitor who asks too often', async () => {
    const limiter = { limit: vi.fn(async () => ({ success: false })) };
    expect((await suggest(post({ query: 'abc' }), 'k', limiter, send as typeof fetch)).status).toBe(429);
  });

  it('says when Bing fails', async () => {
    const down = async () => new Response('', { status: 500 });
    expect((await suggest(post({ query: 'abc' }), 'k', undefined, down as typeof fetch)).status).toBe(502);
    const broken = () => Promise.reject(new Error('offline'));
    expect((await suggest(post({ query: 'abc' }), 'k', undefined, broken as typeof fetch)).status).toBe(502);
  });
});
