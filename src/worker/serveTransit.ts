// Serves the transit timetables built by scripts/transit/buildTransit.ts from their R2 bucket. A timetable's name
// carries a hash of its contents, so it never changes and is cached for good; the manifest that names them is
// cached only briefly, so a new build shows up within minutes.
import { TRANSIT_PATH } from '../features/transit/domain/transitDay';

export interface TransitObject {
  body: ReadableStream | ArrayBuffer;
  httpEtag: string;
}

export interface TransitBucket {
  get(key: string): Promise<TransitObject | null>;
}

/** The part of the Workers cache used here. */
export interface TransitCache {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
}

// A region's files are in a folder of its name: "seattle/manifest.json", "seattle/weekday-20270104-<hash>.bin.gz". The
// older flat names ("seattle.json", "seattle-weekday-…") are still served, for pages opened before the move.
const MANIFEST = /^(?:[a-z0-9-]+\/manifest|[a-z0-9]+)\.json$/;
const TIMETABLE = /^(?:[a-z0-9-]+\/)?[a-z0-9-]+\.bin\.gz$/;
const FARES = /^(?:[a-z0-9-]+\/)?[a-z0-9-]*fares-[a-z0-9]+\.json$/;

export const isTransitRequest = (pathname: string) => pathname.startsWith(TRANSIT_PATH);

export async function serveTransit(
  request: Request,
  bucket: TransitBucket | undefined,
  cache?: TransitCache,
  later: (work: Promise<unknown>) => void = () => {},
): Promise<Response> {
  const url = new URL(request.url);
  const key = url.pathname.slice(TRANSIT_PATH.length);
  const manifest = MANIFEST.test(key);
  const fares = FARES.test(key);
  if (!manifest && !fares && !TIMETABLE.test(key)) return new Response('Not found', { status: 404 });
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });

  const stored = `${url.origin}${url.pathname}`;
  // A page that found a manifest out of date asks again with ?fresh, past the edge copy.
  const hit = url.searchParams.has('fresh') ? undefined : await cache?.match(stored);
  if (hit) return hit;
  const object = await bucket?.get(key);
  if (!object) return new Response('Not found', { status: 404 });
  const response = new Response(object.body, {
    headers: {
      // Gzipped by the build and unzipped by the page itself, so no content-encoding is set and nothing re-encodes it.
      'content-type': manifest || fares ? 'application/json' : 'application/octet-stream',
      etag: object.httpEtag,
      'cache-control': manifest ? 'public, max-age=300' : 'public, max-age=31536000, immutable',
    },
  });
  if (!cache) return response;
  const copy = response.clone();
  later(cache.put(stored, copy));
  return response;
}
