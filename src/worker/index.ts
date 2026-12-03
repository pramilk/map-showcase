// Serves the static site and writes the visitor's approximate position into map pages, so a map opens near them.
// Cloudflare derives the position from the IP address. Nothing is stored or logged.
import { INITIAL_VIEW_META, parseInitialView } from '../shared/map/initialView';
import { ARCHIVE_PATH } from '../shared/routing/routingData';
import { DEMOS } from '../shared/site/demos';
import { addressAt, isReverseRequest, isSuggestRequest, suggest } from './bing';
import { geocode, isGeocodeRequest } from './geocode';
import type { RateLimiter } from './guard';
import { type ArchiveBucket, serveArchive } from './serveArchive';
import { isLiveRequest, serveLive } from './serveLive';
import { isTransitRequest, serveTransit, type TransitBucket } from './serveTransit';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** The R2 bucket of data archives, read only. */
  DATA: ArchiveBucket;
  /** The R2 bucket of transit timetables, written by scripts/transit/uploadTransit.mjs. */
  TRANSIT?: TransitBucket;
  /** The Bing Maps key, a secret (`wrangler secret put BING_MAPS_KEY`). Without it addresses go to the Census Bureau. */
  BING_MAPS_KEY?: string;
  /** Limits how often one visitor may ask for addresses. */
  ADDRESS_LIMITER?: RateLimiter;
}

declare const caches: { default: import('./serveArchive').RangeStore };

/** Only these pages have a map to centre; every other page stays cacheable. */
const MAP_PAGES = new Set(DEMOS.filter((demo) => demo.status === 'live').map((demo) => `/${demo.slug}/`));

declare const HTMLRewriter: new () => {
  on(
    selector: string,
    handlers: { element(element: { setAttribute(name: string, value: string): void }): void },
  ): { transform(response: Response): Response };
};

/** A city centroid is all an IP address gives, so more digits would claim precision that is not there. */
const DECIMALS = 2;

export default {
  async fetch(request: Request, env: Env, context?: { waitUntil(work: Promise<unknown>): void }): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (isGeocodeRequest(request)) return geocode(request, fetch, env.BING_MAPS_KEY, env.ADDRESS_LIMITER);
    if (isSuggestRequest(request)) return suggest(request, env.BING_MAPS_KEY, env.ADDRESS_LIMITER);
    if (isReverseRequest(request)) return addressAt(request, env.BING_MAPS_KEY, env.ADDRESS_LIMITER);
    if (isLiveRequest(pathname)) return serveLive(request, fetch);
    if (isTransitRequest(pathname)) {
      const cache = typeof caches === 'undefined' ? undefined : caches.default;
      return serveTransit(request, env.TRANSIT, cache, (work) => context?.waitUntil(work));
    }
    if (pathname.startsWith(ARCHIVE_PATH)) {
      const cache = typeof caches === 'undefined' ? undefined : caches.default;
      return serveArchive(request, env.DATA, cache, (work) => context?.waitUntil(work));
    }
    const response = await env.ASSETS.fetch(request);
    if (!MAP_PAGES.has(pathname) || !response.headers.get('content-type')?.startsWith('text/html')) return response;

    const { cf } = request as Request & { cf?: { latitude?: string; longitude?: string } };
    const position = parseInitialView(`${cf?.longitude ?? ''},${cf?.latitude ?? ''}`);
    if (!position) return response;

    const rewritten = new HTMLRewriter()
      .on(`meta[name="${INITIAL_VIEW_META}"]`, {
        element: (element) =>
          element.setAttribute('content', `${position.lon.toFixed(DECIMALS)},${position.lat.toFixed(DECIMALS)}`),
      })
      .transform(response);
    const result = new Response(rewritten.body, rewritten);
    // The page now differs per visitor, so no shared cache may keep it.
    result.headers.set('cache-control', 'private, no-store');
    return result;
  },
};
