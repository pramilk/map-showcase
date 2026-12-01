import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type DragEngine, dragFeature } from './dragFeature';

function fakeMap() {
  const listeners = new Map<string, (event?: unknown) => void>();
  const canvas = document.createElement('canvas');
  const map = {
    on: vi.fn((type: string, second: unknown, third?: unknown) => {
      listeners.set(type, (third ?? second) as (event?: unknown) => void);
    }),
    off: vi.fn((type: string) => listeners.delete(type)),
    getCanvas: () => canvas,
    // One degree is ten pixels.
    project: ([lon, lat]: [number, number]) => ({ x: lon * 10, y: lat * 10 }),
    unproject: ([x, y]: [number, number]) => ({ lng: x / 10, lat: y / 10 }),
  };
  return { map: map as unknown as DragEngine, listeners, canvas };
}

// Pressed 20 px above the place at lon 0, lat 5.
const press = (index: unknown) => ({
  features: [{ properties: { index }, geometry: { type: 'Point', coordinates: [0, 5] } }],
  point: { x: 0, y: 30 },
  preventDefault: vi.fn(),
});

describe('dragFeature', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('reports where the dragged feature is, then lets go on release', () => {
    const { map, listeners, canvas } = fakeMap();
    const listener = vi.fn();
    dragFeature(map, 'layer', listener);
    const event = press(2);
    listeners.get('mousedown')?.(event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(canvas.style.cursor).toBe('grabbing');

    listeners.get('mousemove')?.({ point: { x: 1900, y: -10 } });
    window.dispatchEvent(new Event('pointerup'));
    expect(listener).toHaveBeenCalledWith(2, { lat: 1, lon: -170 });
    expect(listeners.has('mousemove')).toBe(false);
    expect(canvas.style.cursor).toBe('');
  });

  it('says once where a feature that moved is let go, and says nothing for a click', () => {
    const { map, listeners } = fakeMap();
    const onEnd = vi.fn();
    dragFeature(map, 'layer', vi.fn(), onEnd);
    listeners.get('mousedown')?.(press(3));
    window.dispatchEvent(new Event('pointerup'));
    expect(onEnd).not.toHaveBeenCalled();

    listeners.get('mousedown')?.(press(3));
    listeners.get('mousemove')?.({ point: { x: 1900, y: -10 } });
    window.dispatchEvent(new Event('pointerup'));
    window.dispatchEvent(new Event('pointerup'));
    expect(onEnd).toHaveBeenCalledExactlyOnceWith(3, { lat: 1, lon: -170 });
  });

  it('keeps a shape that names its anchor under the pointer', () => {
    const { map, listeners } = fakeMap();
    const listener = vi.fn();
    dragFeature(map, 'layer', listener);
    const shape = {
      features: [{ properties: { index: 0, anchorLon: 0, anchorLat: 5 }, geometry: { type: 'Polygon' } }],
    };
    // Taken hold of at the same spot as the point above, 20 px from its anchor.
    listeners.get('mousedown')?.({ ...press(0), ...shape });
    listeners.get('mousemove')?.({ point: { x: 1900, y: -10 } });
    window.dispatchEvent(new Event('pointerup'));
    expect(listener).toHaveBeenCalledWith(0, { lat: 1, lon: -170 });
  });

  it('ignores features without an index, shows a move cursor and detaches', () => {
    const { map, listeners, canvas } = fakeMap();
    const detach = dragFeature(map, 'layer', vi.fn());
    listeners.get('mousedown')?.(press(undefined));
    expect(listeners.has('mousemove')).toBe(false);

    listeners.get('mouseenter')?.();
    expect(canvas.style.cursor).toBe('move');
    listeners.get('mouseleave')?.();
    expect(canvas.style.cursor).toBe('');

    detach();
    expect(listeners.size).toBe(0);
  });
});
