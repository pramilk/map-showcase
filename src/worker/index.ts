// Serves the static site and writes the visitor's approximate position into map pages, so a map opens near them.
// Cloudflare derives the position from the IP address. Nothing is stored or logged.
import { INITIAL_VIEW_META, parseInitialView } from '../shared/map/initialView';
import { ARCHIVE_PATH } from '../shared/routing/routingData';
import { type ArchiveBucket, serveArchive } from './serveArchive';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** The R2 bucket of data archives, read only. */
  DATA: ArchiveBucket;
}

declare const HTMLRewriter: new () => {
  on(
    selector: string,
    handlers: { element(element: { setAttribute(name: string, value: string): void }): void },
  ): { transform(response: Response): Response };
};

/** A city centroid is all an IP address gives, so more digits would claim precision that is not there. */
const DECIMALS = 2;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname.startsWith(ARCHIVE_PATH)) return serveArchive(request, env.DATA);
    const response = await env.ASSETS.fetch(request);
    if (!response.headers.get('content-type')?.startsWith('text/html')) return response;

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
