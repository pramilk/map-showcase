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
    const written =
      __type === 'Place' && typeof name === 'string' && name && !formattedAddress.startsWith(name)
        ? `${name}, ${formattedAddress}`
        : formattedAddress;
    if (!written.trim() || seen.has(written)) continue;
    seen.add(written);
    found.push({ text: written });
  }
  return found.slice(0, MAX_SUGGESTIONS);
}

/** The best match in a Locations answer. */
export function parseLocation(answer: unknown): GeocodeMatch | undefined {
  const { name, point } = (first(answer) ?? {}) as { name?: unknown; point?: { coordinates?: unknown } };
  const [lat, lon] = Array.isArray(point?.coordinates) ? point.coordinates : [];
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
  const body = (await request.json().catch(() => null)) as { query?: unknown } | null;
  const query = typeof body?.query === 'string' ? body.query.trim() : '';
  if (!query || query.length > MAX_ADDRESS_LENGTH) return reply(400, { error: 'Something to complete is required' });

  const parameters = new URLSearchParams({
    query,
    includeEntityTypes: [...KINDS].join(','),
    maxResults: String(MAX_SUGGESTIONS),
    key,
  });
  try {
    const response = await send(`${BING}/Autosuggest?${parameters}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return reply(502, { error: 'The address service did not answer' });
    return reply(200, { suggestions: parseSuggestions(await response.json()) });
  } catch {
    return reply(502, { error: 'The address service did not answer' });
  }
}
