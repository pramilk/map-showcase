import { describe, expect, it, vi } from 'vitest';
import { type MapEngine, MapLibreSurface, POPUP_DELAY_MS, type PopupBox } from './MapLibreSurface';
import type { MapOverlay } from './MapSurface';
import { PEAK_LAYER_ID, peakLabel } from './terrainStyle';
import { fakeCanvas } from './testing/fakeCanvas';

const scale = { setUnit: vi.fn() };
const slot = document.createElement('div');
const popup = {
  setLngLat: vi.fn(() => popup),
  setDOMContent: vi.fn((_content: Node) => popup),
  addTo: vi.fn(() => popup),
  remove: vi.fn(() => popup),
  options: {},
};
const popupBox = popup as unknown as PopupBox;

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
    jumpTo: vi.fn(),
    getCenter: vi.fn(() => ({ lng: -122.33, lat: 47.61 })),
    getZoom: vi.fn(() => 10),
    getBearing: vi.fn(() => 0),
    getPitch: vi.fn(() => 0),
    getCanvas: vi.fn(() => document.createElement('canvas')),
    project: vi.fn(),
    getPadding: vi.fn(() => ({ left: 100 })),
    unproject: vi.fn(),
    getLayer: vi.fn(() => ({})),
    queryRenderedFeatures: vi.fn((): unknown[] => []),
    addImage: vi.fn(),
    hasImage: vi.fn(() => false),
    setMissingStyleImageResolver: vi.fn(),
    setLayoutProperty: vi.fn(),
    setPaintProperty: vi.fn(),
    getPixelRatio: vi.fn(() => 1),
    setPixelRatio: vi.fn(),
    loaded: vi.fn(() => true),
    once: vi.fn((type: string, listener: (event?: unknown) => void) => listeners.set(type, listener)),
    triggerRepaint: vi.fn(),
  };
  const fire = (type: string, event?: unknown) => listeners.get(type)?.(event);
  return { engine: spies as unknown as MapEngine, spies, sources, fire };
}

describe('MapLibreSurface', () => {
  it('says which numbered feature the pointer is over', () => {
    const { engine, spies } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    const listener = vi.fn();
    surface.onPointerOver('shapes', listener);
    const calls = spies.on.mock.calls as unknown as [string, string, (event?: unknown) => void][];
    const move = calls.find(([type]) => type === 'mousemove')?.[2];
    move?.({ lngLat: { lat: 1, lng: 2 }, features: [{ properties: { index: 4 } }] });
    expect(listener).toHaveBeenCalledWith({ lat: 1, lon: 2 }, 4, [4]);
  });

  it('reports the resting pointer anywhere, except over a described layer or while dragging', () => {
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    const listener = vi.fn();
    surface.onPointerOver('route', vi.fn());
    const stop = surface.onPointerMove(listener);
    fire('mousemove', { lngLat: { lat: 1, lng: 362 }, point: {} });
    expect(listener).toHaveBeenLastCalledWith({ lat: 1, lon: 2 }, 10);
    fire('mousemove', { lngLat: { lat: 1, lng: 2 }, point: {}, originalEvent: { buttons: 1 } });
    expect(listener).toHaveBeenLastCalledWith(null, 10);

    spies.queryRenderedFeatures.mockReturnValueOnce([{}]);
    fire('mousemove', { lngLat: { lat: 1, lng: 2 }, point: {} });
    expect(listener).toHaveBeenLastCalledWith(null, 10);
    expect(spies.queryRenderedFeatures).toHaveBeenLastCalledWith({}, { layers: ['route'] });

    fire('mouseout');
    expect(listener).toHaveBeenLastCalledWith(null, 10);
    stop();
    expect(spies.off).toHaveBeenCalledWith('mouseout', expect.any(Function));
  });

  it('draws the map finer for a picture, waits for it to be drawn again, and puts it back', async () => {
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    const picture = surface.capture({ pixelRatio: 3 });
    expect(spies.setPixelRatio).toHaveBeenLastCalledWith(3);
    // Not taken at once, though the map is loaded: the tiles are drawn again first.
    expect(spies.triggerRepaint).not.toHaveBeenCalled();
    fire('idle');
    fire('render');
    await expect(picture).resolves.toBeInstanceOf(HTMLCanvasElement);
    expect(spies.setPixelRatio).toHaveBeenLastCalledWith(1);
    getContext.mockRestore();
  });

  it('writes summit heights in the distance unit, on load and when it changes', () => {
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'terrain', scale, slot, popupBox, 'metric');
    fire('style.load');
    expect(spies.setLayoutProperty).toHaveBeenLastCalledWith(PEAK_LAYER_ID, 'text-field', peakLabel('metric'));
    surface.setScaleUnit('imperial');
    expect(JSON.stringify(spies.setLayoutProperty.mock.lastCall)).toContain('ele_ft');
  });

  it('reports which feature of a layer was clicked', () => {
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    const listener = vi.fn();
    const stop = surface.onFeatureClick(['shapes'], listener);
    fire('click', { point: {} });
    spies.queryRenderedFeatures.mockReturnValue([{ properties: { index: 3 } }]);
    fire('click', { point: {} });
    expect(listener.mock.calls).toEqual([[3, [3]]]);
    stop();
    expect(spies.off).toHaveBeenCalled();
  });

  it('draws overlays once the style loads, then updates data in place', () => {
    const { engine, spies, sources, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    surface.setOverlay(overlay);
    expect(spies.addSource).not.toHaveBeenCalled();

    fire('style.load');
    expect(spies.addLayer).toHaveBeenCalledWith({ id: 'o-line', type: 'line', source: 'o' });

    surface.setOverlay(overlay);
    expect(sources.get('o')?.setData).toHaveBeenCalledWith(overlay.data);
    expect(spies.addSource).toHaveBeenCalledTimes(1);
  });

  it('draws an overlay under the labels', () => {
    const { engine, spies, fire } = fakeEngine();
    const water = { id: 'water', type: 'fill', source: 'openmaptiles', paint: { 'fill-color': '#aecfe2' } };
    Object.assign(engine, {
      getStyle: () => ({ layers: [{ id: 'background', type: 'background' }, water, { id: 'label', type: 'symbol' }] }),
    });
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    surface.setOverlay({ ...overlay, id: 'shade', under: 'labels' });
    fire('style.load');
    expect(spies.addLayer).toHaveBeenCalledWith({ id: 'o-line', type: 'line', source: 'shade' }, 'label');
    expect(spies.addLayer).toHaveBeenCalledTimes(1);
  });
  it('restores overlays after a basemap change and ignores the current basemap', () => {
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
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
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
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
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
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
    new MapLibreSurface(fakeEngine().engine, 'bright', scale, slot, popupBox).setScaleUnit('metric');
    expect(scale.setUnit).toHaveBeenCalledWith('metric');
  });

  it('reports the camera at once and after moves, and moves only when it differs', () => {
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    const listener = vi.fn();
    const stop = surface.onCamera(listener);
    const camera = { lat: 47.61, lon: -122.33, zoom: 10, bearing: 0, pitch: 0 };
    expect(listener).toHaveBeenLastCalledWith({ ...camera, lon: expect.closeTo(-122.33, 6) });
    fire('moveend');
    expect(listener).toHaveBeenCalledTimes(2);

    surface.setCamera(camera);
    expect(spies.jumpTo).not.toHaveBeenCalled();
    surface.setCamera({ ...camera, zoom: 12 });
    expect(spies.jumpTo).toHaveBeenCalledWith({ center: [-122.33, 47.61], zoom: 12, bearing: 0, pitch: 0 });
    stop();
  });

  it('does not report a click on a draggable feature, until dragging is removed', () => {
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    const listener = vi.fn();
    surface.onClick(listener);
    const stop = surface.onDrag('handles', vi.fn());
    spies.queryRenderedFeatures.mockReturnValue([{}]);
    // The fake keeps one listener per event, so the click is fired after the drag has registered its own.
    fire('click', { point: {}, lngLat: { lat: 0, lng: 0 } });
    expect(listener).not.toHaveBeenCalled();
    stop();
    spies.on.mockClear();
    surface.onClick(listener);
    fire('click', { point: {}, lngLat: { lat: 0, lng: 0 } });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('draws a badge only for badge images it does not have', () => {
    const { engine, spies } = fakeEngine();
    new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    const [resolve] = spies.setMissingStyleImageResolver.mock.calls[0] ?? [];
    const { pixels } = fakeCanvas();
    resolve('airport');
    resolve('badge-3');
    spies.hasImage.mockReturnValue(true);
    resolve('badge-3');
    expect(spies.addImage).toHaveBeenCalledExactlyOnceWith('badge-3', pixels, { pixelRatio: 2 });
    vi.restoreAllMocks();
  });

  it('reports the pointer over a layer, and shows and removes a popup', () => {
    const { engine, spies } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    const listener = vi.fn();
    const stop = surface.onPointerOver('line', listener);
    const calls = spies.on.mock.calls as unknown as [string, string, (event?: unknown) => void][];
    const handler = (type: string) => calls.find((call) => call[0] === type && call[1] === 'line')?.[2];
    handler('mousemove')?.({ lngLat: { lat: 1, lng: 2 } });
    handler('mouseleave')?.();
    expect(listener.mock.calls).toEqual([[{ lat: 1, lon: 2 }], [null]]);
    stop();

    handler('mousemove')?.({ lngLat: { lat: 1, lng: 2 }, originalEvent: { buttons: 1 } });
    expect(listener).toHaveBeenLastCalledWith(null);

    vi.useFakeTimers();
    surface.setPopup({ point: { lat: 1, lon: 2 }, title: 'Here', rows: [['Distance', '1 mi']] });
    vi.advanceTimersByTime(POPUP_DELAY_MS - 1);
    expect(popup.addTo).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(popup.setLngLat).toHaveBeenCalledWith([2, 1]);
    const content = popup.setDOMContent.mock.calls[0]?.[0] as HTMLElement;
    expect(content.textContent).toBe('HereDistance1 mi');
    // New words for the same place change it at once.
    surface.setPopup({ point: { lat: 1, lon: 2 }, title: 'Here, now', rows: [] });
    const latest = popup.setDOMContent.mock.calls.at(-1)?.[0] as HTMLElement | undefined;
    expect(latest?.textContent).toBe('Here, now');
    // The pointer moving hides it, until it rests again.
    popup.remove.mockClear();
    surface.setPopup({ point: { lat: 3, lon: 4 }, title: 'There', rows: [] });
    expect(popup.remove).toHaveBeenCalled();
    vi.advanceTimersByTime(POPUP_DELAY_MS / 2);
    surface.setPopup({ point: { lat: 5, lon: 6 }, title: 'Further', rows: [] });
    vi.advanceTimersByTime(POPUP_DELAY_MS - 1);
    expect(popup.setLngLat).toHaveBeenLastCalledWith([2, 1]);
    vi.advanceTimersByTime(1);
    expect(popup.setLngLat).toHaveBeenLastCalledWith([6, 5]);
    surface.setPopup(null);
    expect(popup.remove).toHaveBeenCalled();
    // Leaving before the delay is up means it never opens.
    popup.addTo.mockClear();
    surface.setPopup({ point: { lat: 3, lon: 4 }, title: 'There', rows: [] });
    surface.setPopup(null);
    vi.advanceTimersByTime(POPUP_DELAY_MS * 2);
    expect(popup.addTo).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('hangs a popup on the side of its point away from the other end of a line, and leaves it to the map otherwise', () => {
    const { engine, spies } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    vi.useFakeTimers();
    spies.project.mockImplementation(((point: [number, number]) => ({ x: point[0], y: point[1] })) as never);
    // The other end is above the point on the screen, so the popup hangs below it.
    surface.setPopup({ point: { lat: 100, lon: 100 }, awayFrom: { lat: 10, lon: 95 }, title: 'Here', rows: [] });
    vi.advanceTimersByTime(POPUP_DELAY_MS);
    expect(popup.options).toEqual({ anchor: 'top' });
    surface.setPopup(null);
    surface.setPopup({ point: { lat: 100, lon: 100 }, title: 'Here', rows: [] });
    vi.advanceTimersByTime(POPUP_DELAY_MS);
    expect(popup.options).toEqual({});
    vi.useRealTimers();
  });
  it('pulses a ring while there is something live to mark, and stops when there is not', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (step: FrameRequestCallback) => frames.push(step));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    fire('style.load');
    const pulse = { layer: 'ring', from: 10, to: 20, opacity: 0.5, periodMs: 1000 };
    const point = {
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'Point' as const, coordinates: [0, 0] },
    };
    surface.setOverlay({ id: 'live', data: { type: 'FeatureCollection', features: [point] }, layers: [], pulse });
    expect(frames).toHaveLength(1);
    frames.shift()?.(500);
    // Halfway through: three quarters of the way out, eased, and half faded.
    expect(spies.setPaintProperty).toHaveBeenCalledWith('ring', 'circle-radius', 17.5);
    expect(spies.setPaintProperty).toHaveBeenCalledWith('ring', 'circle-opacity', 0.25);
    expect(frames).toHaveLength(1);
    surface.setOverlay({ id: 'live', data: { type: 'FeatureCollection', features: [] }, layers: [], pulse });
    expect(cancelAnimationFrame).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('moves to show every point only when one is off the map or behind the panel', () => {
    const { engine, spies } = fakeEngine();
    const canvas = { clientWidth: 800, clientHeight: 600 } as HTMLCanvasElement;
    spies.getCanvas.mockReturnValue(canvas);
    spies.project.mockImplementation(((point: [number, number]) => ({ x: point[0], y: point[1] })) as never);
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    surface.showAll([{ lat: 300, lon: 400 }]);
    expect(spies.fitBounds).not.toHaveBeenCalled();
    surface.showAll([{ lat: 300, lon: 50 }]);
    surface.showAll([{ lat: 700, lon: 400 }]);
    expect(spies.fitBounds).toHaveBeenCalledTimes(2);
  });

  it('reports errors and removes the map', () => {
    const { engine, spies, fire } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    const listener = vi.fn();
    surface.onError(listener);
    fire('error');
    expect(listener).toHaveBeenCalled();
    surface.destroy();
    expect(spies.remove).toHaveBeenCalled();
  });

  it('says which style layers draw something at a point, once each, and by name', () => {
    const { engine, spies } = fakeEngine();
    spies.project.mockReturnValue({ x: 100, y: 50 });
    spies.queryRenderedFeatures.mockReturnValue([
      { layer: { id: 'poi_r1' }, sourceLayer: 'poi', properties: { name: 'Cafe', 'name:latin': 'Cafe L' } },
      { layer: { id: 'water' }, sourceLayer: 'water', properties: {} },
      { layer: { id: 'water' }, sourceLayer: 'water', properties: {} },
    ]);
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    expect(surface.featuresAt({ lat: 1, lon: 2 })).toEqual([
      { layerId: 'poi_r1', sourceLayer: 'poi', name: 'Cafe L' },
      { layerId: 'water', sourceLayer: 'water', name: null },
    ]);
    expect(spies.project).toHaveBeenCalledWith([2, 1]);
    expect(spies.queryRenderedFeatures).toHaveBeenCalledWith([
      [96, 46],
      [104, 54],
    ]);
  });

  it('gives the map a style of its own, changed in place unless asked to start afresh', () => {
    const { engine, spies } = fakeEngine();
    const surface = new MapLibreSurface(engine, 'bright', scale, slot, popupBox);
    const style = { version: 8, sources: {}, layers: [] } as never;
    surface.setStyleSpec(style);
    expect(spies.setStyle).toHaveBeenLastCalledWith(style, { diff: true, validate: false });
    surface.setStyleSpec(style, { diff: false });
    expect(spies.setStyle).toHaveBeenLastCalledWith(style, { diff: false, validate: false });
  });
});
