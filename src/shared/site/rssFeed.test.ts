import { describe, expect, it } from 'vitest';
import { rssFeed } from './rssFeed';

describe('rssFeed', () => {
  it('writes well-formed XML with escaped text', () => {
    const xml = rssFeed({ title: 'A & B', description: 'd', url: 'https://x.test/' }, [
      { title: '<One>', description: '"quoted"', url: 'https://x.test/1/', published: new Date('2026-11-30') },
    ]);
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    expect(parsed.querySelector('parsererror')).toBeNull();
    expect(parsed.querySelector('item > title')?.textContent).toBe('<One>');
    expect(parsed.querySelector('channel > title')?.textContent).toBe('A & B');
    expect(parsed.querySelector('pubDate')?.textContent).toContain('30 Nov 2026');
  });
});
