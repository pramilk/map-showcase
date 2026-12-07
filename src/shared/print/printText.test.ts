import { afterEach, describe, expect, it, vi } from 'vitest';
import { printText } from './printText';

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('printText', () => {
  it('puts the title and text in a hidden page, taking the text as text and not as markup', () => {
    // jsdom has no printer: it reports that window.print is not implemented.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    printText('Trip', '<b>Walk</b> 4 min');
    const page = document.querySelector('iframe')?.contentDocument;
    expect(page?.querySelector('h1')?.textContent).toBe('Trip');
    expect(page?.querySelector('pre')?.textContent).toBe('<b>Walk</b> 4 min');
    expect(page?.querySelector('pre b')).toBeNull();
  });
});
