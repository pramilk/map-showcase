// Bing Maps address services: suggestions while an address is typed, and the position of the one chosen. Only
// addresses and places are asked for. Nothing here is stored, cached or logged, and the key never leaves the Worker.
import {
  type AddressSuggestion,
  type GeocodeMatch,
  MAX_ADDRESS_LENGTH,
  SUGGEST_PATH,
} from '../shared/geocode/geocodeApi';
import { type RateLimiter, refusal, reply } from './guard';

const BING = 'https://dev.virtualearth.net/REST/v1';
const MAX_SUGGESTIONS = 5;
const TIMEOUT_MS = 8000;
/** What is offered: street addresses and named places, not shops or other businesses. */
const KINDS = new Set(['Address', 'Place']);

const first = (answer: unknown): unknown =>
  (answer as { resourceSets?: { resources?: unknown[] }[] })?.resourceSets?.[0]?.resources?.[0];

const STATES: Record<string, string> = {
  Alabama: 'AL',
  Alaska: 'AK',
  Arizona: 'AZ',
  Arkansas: 'AR',
  California: 'CA',
  Colorado: 'CO',
  Connecticut: 'CT',
  Delaware: 'DE',
  'District of Columbia': 'DC',
  Florida: 'FL',
  Georgia: 'GA',
  Hawaii: 'HI',
  Idaho: 'ID',
  Illinois: 'IL',
  Indiana: 'IN',
  Iowa: 'IA',
  Kansas: 'KS',
  Kentucky: 'KY',
  Louisiana: 'LA',
  Maine: 'ME',
  Maryland: 'MD',
  Massachusetts: 'MA',
  Michigan: 'MI',
  Minnesota: 'MN',
  Mississippi: 'MS',
  Missouri: 'MO',
  Montana: 'MT',
  Nebraska: 'NE',
  Nevada: 'NV',
  'New Hampshire': 'NH',
  'New Jersey': 'NJ',
  'New Mexico': 'NM',
  'New York': 'NY',
  'North Carolina': 'NC',
  'North Dakota': 'ND',
  Ohio: 'OH',
  Oklahoma: 'OK',
  Oregon: 'OR',
  Pennsylvania: 'PA',
  'Rhode Island': 'RI',
  'South Carolina': 'SC',
  'South Dakota': 'SD',
  Tennessee: 'TN',
  Texas: 'TX',
  Utah: 'UT',
  Vermont: 'VT',
  Virginia: 'VA',
  Washington: 'WA',
  'West Virginia': 'WV',
  Wisconsin: 'WI',
  Wyoming: 'WY',
};

/**
 * Writes a US state at the end of an address as its two letters. Only the last part is looked at, so that a city or a
 * street named like a state is left alone.
 */
export function abbreviateState(address: string): string {
  const parts = address.split(', ');
  const last = parts.at(-1)?.match(/^(.+?)( \d{5}(?:-\d{4})?)?$/);
  const code = last?.[1] ? STATES[last[1]] : undefined;
  if (!code || parts.length < 2) return address;
  return [...parts.slice(0, -1), `${code}${last?.[2] ?? ''}`].join(', ');
}

/** The addresses and places in an Autosuggest answer, written out in full; anything else is left out. */
export function parseSuggestions(answer: unknown): AddressSuggestion[] {
  const values = (first(answer) as { value?: unknown } | undefined)?.value;
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const found: AddressSuggestion[] = [];
  for (const value of values) {
    const { __type, name, address } = (value ?? {}) as Record<string, unknown>;
    const { formattedAddress } = (address ?? {}) as Record<string, unknown>;
    if (typeof __type !== 'string' || !KINDS.has(__type) || typeof formattedAddress !== 'string') continue;
    const written = abbreviateState(
      __type === 'Place' && typeof name === 'string' && name && !formattedAddress.startsWith(name)
        ? `${name}, ${formattedAddress}`
        : formattedAddress,
    );
    if (!written.trim() || seen.has(written)) continue;
    seen.add(written);
    found.push({ text: written });
  }
  return found.slice(0, MAX_SUGGESTIONS);
}

/**
 * The best match in a Locations answer, at its routing point: where the building's road is reached, which is on the
 * road, rather than the rooftop that `point` gives. Where Bing gives no routing point the rooftop is used.
 */
export function parseLocation(answer: unknown): GeocodeMatch | undefined {
  const { name, point, geocodePoints } = (first(answer) ?? {}) as {
    name?: unknown;
    point?: { coordinates?: unknown };
    geocodePoints?: unknown;
  };
  const routing = Array.isArray(geocodePoints)
    ? geocodePoints.find(
        (each: { usageTypes?: unknown }) => Array.isArray(each?.usageTypes) && each.usageTypes.includes('Route'),
      )
    : undefined;
  const coordinates = (routing as { coordinates?: unknown } | undefined)?.coordinates ?? point?.coordinates;
  const [lat, lon] = Array.isArray(coordinates) ? coordinates : [];
  return typeof name === 'string' && typeof lat === 'number' && typeof lon === 'number'
    ? { address: name, lat, lon }
    : undefined;
}

/** Find a Location by Address: the position of one typed or chosen address. Throws when Bing does not answer. */
export async function locateWithBing(
  address: string,
  key: string,
  send: typeof fetch,
): Promise<GeocodeMatch | undefined> {
  const query = new URLSearchParams({ query: address, maxResults: '1', key });
  const response = await send(`${BING}/Locations?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error('Bing did not answer');
  return parseLocation(await response.json());
}

/** Digits kept: two decimals is about a kilometre, which is all that ranking nearby places needs. */
const coarse = (degrees: number) => degrees.toFixed(2);
const inRange = (lat: unknown, lon: unknown): lat is number =>
  typeof lat === 'number' && typeof lon === 'number' && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
const NEAR_ME_M = 5000;

/** What Bing is told about where to look: the map being viewed as a box, and where the visitor is. */
export function biasParameters(hint: unknown): Record<string, string> {
  const { view, location } = (hint ?? {}) as { view?: Record<string, unknown>; location?: Record<string, unknown> };
  const found: Record<string, string> = {};
  const { north, south, east, west } = view ?? {};
  // A box across the date line cannot be written as north-west to south-east, so it is left out.
  if (inRange(north, west) && inRange(south, east) && north >= south && (west as number) <= (east as number)) {
    // Its south-west corner, then its north-east: the order of the example in Bing's documentation, which Bing accepts.
    // (The documentation's text says north-west first, and Bing answers that with an error.)
    found['userMapView'] = [south, west, north, east].map((degrees) => coarse(degrees as number)).join(',');
  }
  if (inRange(location?.['lat'], location?.['lon'])) {
    const { lat, lon } = location as { lat: number; lon: number };
    found['userLocation'] = `${coarse(lat)},${coarse(lon)},${NEAR_ME_M}`;
  }
  return found;
}

export const isSuggestRequest = (request: Request) => new URL(request.url).pathname === SUGGEST_PATH;

export async function suggest(
  request: Request,
  key: string | undefined,
  limiter?: RateLimiter,
  send: typeof fetch = fetch,
): Promise<Response> {
  const refused = await refusal(request, limiter);
  if (refused) return refused;
  // Without a key there is nothing to ask; the page then offers only saved places.
  if (!key) return reply(503, { error: 'Suggestions are not set up' });
  const body = (await request.json().catch(() => null)) as { query?: unknown; hint?: unknown } | null;
  const query = typeof body?.query === 'string' ? body.query.trim() : '';
  if (!query || query.length > MAX_ADDRESS_LENGTH) return reply(400, { error: 'Something to complete is required' });

  const bias = biasParameters(body?.hint);
  const ask = (extra: Record<string, string>) =>
    send(
      `${BING}/Autosuggest?${new URLSearchParams({
        query,
        ...extra,
        includeEntityTypes: [...KINDS].join(','),
        maxResults: String(MAX_SUGGESTIONS),
        key,
      })}`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
  try {
    let response = await ask(bias);
    // Where to look only improves the ranking, so if Bing will not take it, suggest without it.
    if (!response.ok && Object.keys(bias).length > 0) response = await ask({});
    if (!response.ok) return reply(502, { error: 'The address service did not answer' });
    return reply(200, { suggestions: parseSuggestions(await response.json()) });
  } catch {
    return reply(502, { error: 'The address service did not answer' });
  }
}
