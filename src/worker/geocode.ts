// Looks up a street address, which browsers cannot ask for directly: with Bing Maps where this Worker has a key, and
// otherwise with the US Census Bureau. The address arrives in the request body, not the address line, and is neither
// stored, cached nor logged here.
import { GEOCODE_PATH, type GeocodeMatch, MAX_ADDRESS_LENGTH } from '../shared/geocode/geocodeApi';
import { locateWithBing } from './bing';
import { type RateLimiter, refusal, reply } from './guard';

const CENSUS = 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress';
const MAX_MATCHES = 5;
const TIMEOUT_MS = 10_000;

/** The matches in a Census answer; anything not shaped as expected is left out. */
export function parseCensus(answer: unknown): GeocodeMatch[] {
  const matches = (answer as { result?: { addressMatches?: unknown } })?.result?.addressMatches;
  if (!Array.isArray(matches)) return [];
  return matches.slice(0, MAX_MATCHES).flatMap((match) => {
    const { matchedAddress, coordinates } = (match ?? {}) as Record<string, unknown>;
    const { x, y } = (coordinates ?? {}) as Record<string, unknown>;
    return typeof matchedAddress === 'string' && typeof x === 'number' && typeof y === 'number'
      ? [{ address: matchedAddress, lat: y, lon: x }]
      : [];
  });
}

export const isGeocodeRequest = (request: Request) => new URL(request.url).pathname === GEOCODE_PATH;

async function census(address: string, send: typeof fetch): Promise<GeocodeMatch[]> {
  const query = new URLSearchParams({ address, benchmark: 'Public_AR_Current', format: 'json' });
  const response = await send(`${CENSUS}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error('The Census Bureau did not answer');
  return parseCensus(await response.json());
}

export async function geocode(
  request: Request,
  send: typeof fetch = fetch,
  bingKey?: string,
  limiter?: RateLimiter,
): Promise<Response> {
  const refused = await refusal(request, limiter);
  if (refused) return refused;
  const body = (await request.json().catch(() => null)) as { address?: unknown } | null;
  const address = typeof body?.address === 'string' ? body.address.trim() : '';
  if (!address || address.length > MAX_ADDRESS_LENGTH) return reply(400, { error: 'An address is required' });

  try {
    if (bingKey) {
      const match = await locateWithBing(address, bingKey, send);
      return reply(200, { matches: match ? [match] : [] });
    }
    return reply(200, { matches: await census(address, send) });
  } catch {
    return reply(502, { error: 'The address service did not answer' });
  }
}
