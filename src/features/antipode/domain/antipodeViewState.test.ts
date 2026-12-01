import { describe, expect, it } from 'vitest';
import { decodeAntipodeView, EMPTY_ANTIPODE, encodeAntipodeView } from './antipodeViewState';

describe('antipodeViewState', () => {
  it('keeps the place and the choices in the address', () => {
    const fragment = 'from=40.42000,-3.70000&flipped=0&base=none';
    expect(encodeAntipodeView(decodeAntipodeView(`#${fragment}`))).toBe(fragment);
  });

  it('starts empty, and ignores nonsense', () => {
    expect(decodeAntipodeView('from=up,down')).toEqual(EMPTY_ANTIPODE);
    expect(encodeAntipodeView(EMPTY_ANTIPODE)).toBe('');
  });
});
