import { describe, expect, it } from 'vitest';
import { decodeAntipodeView, EMPTY_ANTIPODE, encodeAntipodeView } from './antipodeViewState';

describe('antipodeViewState', () => {
  it('keeps the place in the address', () => {
    expect(encodeAntipodeView(decodeAntipodeView('#from=40.42000,-3.70000'))).toBe('from=40.42000,-3.70000');
  });

  it('starts empty, and ignores nonsense and older settings', () => {
    expect(decodeAntipodeView('from=up,down&base=none')).toEqual(EMPTY_ANTIPODE);
    expect(encodeAntipodeView(EMPTY_ANTIPODE)).toBe('');
  });
});
