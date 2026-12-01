import { describe, expect, it } from 'vitest';
import { decodeEclipseView, EMPTY_ECLIPSE, encodeEclipseView } from './eclipseViewState';

describe('eclipseViewState', () => {
  it('keeps the kind, the eclipse and the place', () => {
    const fragment = 'type=lunar&e=2025-03-14&from=47.60000,-122.30000&base=none';
    expect(encodeEclipseView(decodeEclipseView(`#${fragment}`))).toBe(fragment);
  });

  it('ignores years it does not cover, and nonsense', () => {
    expect(decodeEclipseView('e=1800-01-01&type=comet&from=x')).toEqual(EMPTY_ECLIPSE);
  });
});
