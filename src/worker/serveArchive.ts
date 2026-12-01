// Serves byte ranges of the data archives kept in R2, from the site's own address, so the browser needs no
// cross-origin permission. Read-only, and only the files listed here.
import { ARCHIVE_PATH, ROUTING_ARCHIVE } from '../shared/routing/routingData';

export interface ArchiveObject {
  body: ReadableStream | ArrayBuffer;
  size: number;
  httpEtag: string;
}

export interface ArchiveBucket {
  get(key: string, options: { range: { offset: number; length: number } }): Promise<ArchiveObject | null>;
}

const ALLOWED = new Set([ROUTING_ARCHIVE]);
/** More than any directory or tile in the archive. */
const MAX_BYTES = 16 * 1024 * 1024;
const RANGE = /^bytes=(\d+)-(\d+)$/;

export async function serveArchive(request: Request, bucket: ArchiveBucket): Promise<Response> {
  const key = new URL(request.url).pathname.slice(ARCHIVE_PATH.length);
  if (!ALLOWED.has(key)) return new Response('Not found', { status: 404 });
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });

  const range = RANGE.exec(request.headers.get('range') ?? '');
  const offset = Number(range?.[1]);
  const length = Number(range?.[2]) - offset + 1;
  // Whole-file requests are refused: the archive is gigabytes.
  if (!range || !(length > 0) || length > MAX_BYTES) return new Response('A byte range is required', { status: 416 });

  const object = await bucket.get(key, { range: { offset, length } });
  if (!object) return new Response('Not found', { status: 404 });
  const end = Math.min(offset + length, object.size) - 1;
  return new Response(object.body, {
    status: 206,
    headers: {
      'content-type': 'application/octet-stream',
      'content-range': `bytes ${offset}-${end}/${object.size}`,
      etag: object.httpEtag,
      // The file name carries the build date and is never overwritten.
      'cache-control': 'public, max-age=31536000, immutable',
    },
  });
}
