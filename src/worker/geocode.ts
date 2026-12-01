// Looks up a US street address with the Census Bureau, which browsers cannot call directly. The address arrives in the
// request body, not the address line, and is neither stored, cached nor logged here.
import { GEOCODE_PATH, type GeocodeMatch, MAX_ADDRESS_LENGTH } from '../shared/geocode/geocodeApi';

const CENSUS = 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress';
const MAX_MATCHES = 5;
const TIMEOUT_MS = 10_000;

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
  });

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

export async function geocode(request: Request, send: typeof fetch = fetch): Promise<Response> {
  if (request.method !== 'POST') return reply(405, { error: 'Use POST' });
  // Only this site's pages may use it: it is not a public proxy.
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return reply(403, { error: 'Not allowed' });
  const body = (await request.json().catch(() => null)) as { address?: unknown } | null;
  const address = typeof body?.address === 'string' ? body.address.trim() : '';
  if (!address || address.length > MAX_ADDRESS_LENGTH) return reply(400, { error: 'An address is required' });

  const query = new URLSearchParams({ address, benchmark: 'Public_AR_Current', format: 'json' });
  try {
    const response = await send(`${CENSUS}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return reply(502, { error: 'The address service did not answer' });
    return reply(200, { matches: parseCensus(await response.json()) });
  } catch {
    return reply(502, { error: 'The address service did not answer' });
  }
}
