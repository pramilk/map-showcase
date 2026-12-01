import { afterEach, describe, expect, it, vi } from 'vitest';
import { badgeId, badgeNumber, drawBadge } from './numberBadge';
import { fakeCanvas } from './testing/fakeCanvas';

describe('number pins', () => {
  afterEach(() => vi.restoreAllMocks());

  it('names pins and reads the names back', () => {
    expect(badgeNumber(badgeId(12))).toBe(12);
    expect(badgeNumber('airport')).toBeNull();
    expect(badgeNumber('badge-x')).toBeNull();
  });

  it('draws the number, and gives up without a canvas', () => {
    const canvas = fakeCanvas();
    expect(drawBadge(7)).toBe(canvas.pixels);
    expect(canvas.fillText).toHaveBeenCalledWith('7', 34, 33.5);

    canvas.getContext.mockReturnValue(null);
    expect(drawBadge(7)).toBeNull();
  });
});
