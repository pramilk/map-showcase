// Passes on the agencies' live feeds (GTFS-realtime), which a page cannot fetch itself, as they send no CORS headers.
// Only the feeds named in transitRegions.ts are fetched, so this is no open proxy, and each is kept at the edge for a
// few seconds, so however many pages are open, each agency is asked only a few times a minute.
import { TRANSIT_PATH } from '../features/transit/domain/transitDay';
import { LIVE_KINDS, type LiveKind, transitRegion } from '../features/transit/domain/transitRegions';

/** The agencies refresh their feeds every 15 to 30 seconds. */
export const LIVE_SECONDS = 15;

const LIVE_PATH = `${TRANSIT_PATH}live/`;
const NAME = /^([a-z0-9-]+)\/([a-z0-9-]+)\/([a-z]+)\.pb$/;

export const isLiveRequest = (pathname: string) => pathname.startsWith(LIVE_PATH);

export type Fetcher = (url: string, init?: RequestInit & { cf?: Record<string, unknown> }) => Promise<Response>;

/** Where a live path's feed comes from, or null for any path not of a configured feed. */
export function liveSource(pathname: string): string | null {
  const match = NAME.exec(pathname.slice(LIVE_PATH.length));
  if (!match) return null;
  const [, region = '', feed = '', kind = ''] = match;
  if (!LIVE_KINDS.includes(kind as LiveKind)) return null;
  return transitRegion(region)?.feeds.find((each) => each.id === feed)?.live?.[kind as LiveKind] ?? null;
}

export async function serveLive(request: Request, fetcher: Fetcher): Promise<Response> {
  const source = liveSource(new URL(request.url).pathname);
  if (!source) return new Response('Not found', { status: 404 });
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  let upstream: Response;
  try {
    upstream = await fetcher(source, { cf: { cacheTtl: LIVE_SECONDS, cacheEverything: true } });
  } catch {
    upstream = new Response(null, { status: 502 });
  }
  if (!upstream.ok) {
    return new Response('The live feed could not be reached.', {
      status: 502,
      headers: { 'cache-control': 'no-store' },
    });
  }
  return new Response(upstream.body, {
    headers: {
      'content-type': 'application/x-protobuf',
      'cache-control': `public, max-age=${LIVE_SECONDS}`,
    },
  });
}
