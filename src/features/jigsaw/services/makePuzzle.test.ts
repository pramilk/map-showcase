import { describe, expect, it } from 'vitest';
import { captureRatio } from './makePuzzle';

describe('captureRatio', () => {
  it('draws the map fine enough for a sharp picture, more so on a computer than a phone', () => {
    // A frame 900 CSS pixels wide on an ordinary screen: drawn at about 3.1, kept to 3.
    expect(captureRatio(900, 1, false)).toBe(3);
    // A wide frame needs less.
    expect(captureRatio(1400, 1, false)).toBeCloseTo(2, 9);
    expect(captureRatio(1000, 1, true)).toBe(2);
  });

  it('never draws coarser than the screen already does', () => {
    expect(captureRatio(2000, 2, true)).toBe(2);
    expect(captureRatio(0, 1, false)).toBe(3);
  });
});
