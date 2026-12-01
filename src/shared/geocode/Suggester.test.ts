import { describe, expect, it, vi } from 'vitest';
import { WorkerSuggester } from './Suggester';

describe('WorkerSuggester', () => {
  it('asks the Worker with the text in the body, not the address line', async () => {
    const send = vi.fn(async () => new Response(JSON.stringify({ suggestions: [{ text: '1 Main St' }] })));
    expect(await new WorkerSuggester(send as typeof fetch).suggest('1 main')).toEqual([{ text: '1 Main St' }]);
    expect(send).toHaveBeenCalledWith(
      '/api/suggest',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ query: '1 main' }) }),
    );
  });

  it('sends where the visitor is looking along with what is typed', async () => {
    const send = vi.fn(async () => new Response(JSON.stringify({ suggestions: [] })));
    const view = { north: 48, south: 47, east: -122, west: -123 };
    await new WorkerSuggester(send as typeof fetch).suggest('1 main', undefined, { view });
    expect(send).toHaveBeenCalledWith(
      '/api/suggest',
      expect.objectContaining({ body: JSON.stringify({ query: '1 main', hint: { view } }) }),
    );
  });

  it('offers nothing, rather than an error, when the service fails', async () => {
    const down = vi.fn(async () => new Response('', { status: 502 }));
    expect(await new WorkerSuggester(down as typeof fetch).suggest('x')).toEqual([]);
    const broken = () => Promise.reject(new Error('offline'));
    expect(await new WorkerSuggester(broken as typeof fetch).suggest('x')).toEqual([]);
  });

  it('stops asking once the site says it has no key', async () => {
    const send = vi.fn(async () => new Response('', { status: 503 }));
    const suggester = new WorkerSuggester(send as typeof fetch);
    await suggester.suggest('abc');
    await suggester.suggest('abcd');
    expect(send).toHaveBeenCalledTimes(1);
  });
});
