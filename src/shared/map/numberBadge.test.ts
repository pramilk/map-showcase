import { afterEach, describe, expect, it, vi } from 'vitest';
import { badgeId, badgeNumber, drawBadge } from './numberBadge';

describe('number badges', () => {
  afterEach(() => vi.restoreAllMocks());

  it('names badges and reads the names back', () => {
    expect(badgeNumber(badgeId(12))).toBe(12);
    expect(badgeNumber('airport')).toBeNull();
    expect(badgeNumber('badge-x')).toBeNull();
  });

  it('draws the number, and gives up without a canvas', () => {
    const image = {} as ImageData;
    const fillText = vi.fn();
    const context = { beginPath() {}, arc() {}, fill() {}, stroke() {}, fillText, getImageData: () => image };
    const get = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    get.mockReturnValueOnce(context as unknown as ReturnType<HTMLCanvasElement['getContext']>);
    expect(drawBadge(7)).toBe(image);
    expect(fillText).toHaveBeenCalledWith('7', 26, 27);

    get.mockReturnValueOnce(null);
    expect(drawBadge(7)).toBeNull();
  });
});
