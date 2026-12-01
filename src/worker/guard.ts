// What the address routes share: who may call them, and how they answer.

/** Counts calls per visitor, where the Worker has the Cloudflare rate limiter bound. */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
  });

/**
 * Whether a browser is calling from one of this site's own pages. A page of another site is refused by its browser's
 * own headers, so the Bing key cannot be used from there; a program that makes up headers is held back by the limiter.
 */
export function fromThisSite(request: Request): boolean {
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return false;
  const origin = request.headers.get('origin');
  return origin === null || origin === new URL(request.url).origin;
}

/** The refusal for a request that may not go on, or nothing when it may. */
export async function refusal(request: Request, limiter?: RateLimiter): Promise<Response | undefined> {
  if (request.method !== 'POST') return reply(405, { error: 'Use POST' });
  if (!fromThisSite(request)) return reply(403, { error: 'Not allowed' });
  // The address of the visitor is only the name of a counter and is not kept.
  const key = request.headers.get('cf-connecting-ip') ?? 'unknown';
  if (limiter && !(await limiter.limit({ key })).success) return reply(429, { error: 'Too many requests' });
  return undefined;
}
