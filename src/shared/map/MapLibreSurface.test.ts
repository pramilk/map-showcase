import { describe, expect, it, vi } from 'vitest';
import { type MapEngine, MapLibreSurface } from './MapLibreSurface';
import type { MapOverlay } from './MapSurface';

const scale = { setUnit: vi.fn() };
const slot = document.createElement('div');

const overlay: MapOverlay = {
  id: 'o',
  data: { type: 'FeatureCollection', features: [] },
  layers: [{ id: 'o-line', type: 'line' }],
};

function fakeEngine() {
  const listeners = new Map<string, (event?: unknown) => void>();
  const sources = new Map<string, { setData: ReturnType<typeof vi.fn> }>();
  const spies = {
    on: vi.fn((type: string, listener: (event?: unknown) => void) => listeners.set(type, listener)),
    off: vi.fn((type: string) => listeners.delete(type)),
    setStyle: vi.fn(() => sources.clear()),
    addSource: vi.fn((id: string) => sources.set(id, { setData: vi.fn() })),
    getSource: vi.fn((id: string) => sources.get(id)),
    addLayer: vi.fn(),
    fitBounds: vi.fn(),
    remove: vi.fn(),
  };
  const fire = (type: string, event?: unknown) => listeners.get(type)?.(event);
  return { engine: spies as unknown as MapEngine, spies, sources, fire };
}

describe('MapLibreSurface', () => {
  it('draws overlays once the style loads, then updates data in place', () => {
    const { engine, spies, sources, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot);
    surface.setOverlay(overlay);
    expect(spies.addSource).not.toHaveBeenCalled();

    fire('style.load');
    expect(spies.addLayer).toHaveBeenCalledWith({ id: 'o-line', type: 'line', source: 'o' });

    surface.setOverlay(overlay);
    expect(sources.get('o')?.setData).toHaveBeenCalledWith(overlay.data);
    expect(spies.addSource).toHaveBeenCalledTimes(1);
  });

  it('restores overlays after a basemap change and ignores the current basemap', () => {
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot);
    surface.setOverlay(overlay);
    fire('style.load');

    surface.setBasemap('bright');
    expect(spies.setStyle).not.toHaveBeenCalled();
    surface.setBasemap('none');
    fire('style.load');
    expect(spies.addSource).toHaveBeenCalledTimes(2);
  });

  it('reports wrapped click positions until unsubscribed', () => {
    const { engine, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot);
    const listener = vi.fn();
    const unsubscribe = surface.onClick(listener);

    fire('click', { lngLat: { lat: 10, lng: 190 } });
    expect(listener).toHaveBeenCalledWith({ lat: 10, lon: -170 });

    unsubscribe();
    fire('click', { lngLat: { lat: 0, lng: 0 } });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('fits the bounds of the points and does nothing without any', () => {
    const { engine, spies } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot);
    surface.fitTo([]);
    expect(spies.fitBounds).not.toHaveBeenCalled();
    surface.fitTo([
      { lat: 1, lon: 2 },
      { lat: -1, lon: 5 },
    ]);
    expect(spies.fitBounds).toHaveBeenCalledWith(
      [
        [2, -1],
        [5, 1],
      ],
      expect.anything(),
    );
  });

  it('passes the unit to the scale bar', () => {
    new MapLibreSurface(fakeEngine().engine, 'bright', scale, slot).setScaleUnit('metric');
    expect(scale.setUnit).toHaveBeenCalledWith('metric');
  });

  it('reports errors and removes the map', () => {
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot);
    const listener = vi.fn();
    surface.onError(listener);
    fire('error');
    expect(listener).toHaveBeenCalled();
    surface.destroy();
    expect(spies.remove).toHaveBeenCalled();
  });
});
