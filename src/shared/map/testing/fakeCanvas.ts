import { vi } from 'vitest';

/** Stands in for a 2D canvas, which jsdom lacks: records text and returns the given pixels. */
export function fakeCanvas(pixels = {} as ImageData) {
  const fillText = vi.fn();
  const context = new Proxy({} as Record<string | symbol, unknown>, {
    get: (target, name) => {
      if (name === 'fillText') return fillText;
      if (name === 'getImageData') return () => pixels;
      return target[name] ?? (() => {});
    },
    set: (target, name, value) => {
      target[name] = value;
      return true;
    },
  });
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
  getContext.mockReturnValue(context as unknown as ReturnType<HTMLCanvasElement['getContext']>);
  return { pixels, fillText, getContext };
}
