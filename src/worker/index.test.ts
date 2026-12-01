import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';

const written: string[] = [];

class FakeRewriter {
  on(_selector: string, handlers: { element(element: { setAttribute(name: string, value: string): void }): void }) {
    return {
      transform(response: Response) {
        handlers.element({ setAttribute: (_name, value) => written.push(value) });
        return response;
      },
    };
  }
}

const serve = (contentType: string, cf?: object, path = '/elevation-profile/') => {
  vi.stubGlobal('HTMLRewriter', FakeRewriter);
  const request = Object.assign(new Request(`https://example.test${path}`), { cf });
  const env = {
    ASSETS: { fetch: async () => new Response('x', { headers: { 'content-type': contentType } }) },
    DATA: { get: async () => null },
  };
  return worker.fetch(request, env);
};

describe('worker', () => {
  afterEach(() => {
    written.length = 0;
    vi.unstubAllGlobals();
  });

  it('writes a rounded position into HTML and keeps it out of shared caches', async () => {
    const response = await serve('text/html', { latitude: '47.60621', longitude: '-122.33207' });
    expect(written).toEqual(['-122.33,47.61']);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('does not touch pages without a map, so they stay cacheable', async () => {
    const response = await serve('text/html', { latitude: '1', longitude: '2' }, '/blog/');
    expect(written).toEqual([]);
    expect(response.headers.get('cache-control')).toBeNull();
  });

  it('sends data requests to the archive handler', async () => {
    const env = { ASSETS: { fetch: vi.fn() }, DATA: { get: async () => null } };
    const response = await worker.fetch(new Request('https://example.test/data/other.bin'), env);
    expect(response.status).toBe(404);
    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it('leaves other files and unknown positions alone', async () => {
    await serve('text/javascript', { latitude: '1', longitude: '2' });
    const response = await serve('text/html');
    expect(written).toEqual([]);
    expect(response.headers.get('cache-control')).toBeNull();
  });
});
