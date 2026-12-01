import type { MapLayerMouseEvent, MapLayerTouchEvent, Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { wrapLongitude } from '../geo/angles';
import type { LatLon } from '../geo/LatLon';

export type DragEngine = Pick<MapLibreMap, 'on' | 'off' | 'getCanvas' | 'project' | 'unproject'>;

/**
 * Lets the features of one layer be dragged by mouse or finger. Each feature needs an integer `index` property,
 * which is reported with every new position, at most once per frame. Returns a function that undoes it all.
 */
export function dragFeature(
  map: DragEngine,
  layerId: string,
  listener: (index: number, point: LatLon) => void,
  /** Called once, where a feature that has moved is let go. */
  onEnd?: (index: number, point: LatLon) => void,
) {
  const canvas = map.getCanvas();
  let stopDrag: (() => void) | undefined;

  const start = (event: MapLayerMouseEvent | MapLayerTouchEvent) => {
    const index = Number(event.features?.[0]?.properties['index']);
    if (!Number.isInteger(index) || ('points' in event && event.points.length > 1)) return;
    // Keeps the map still while the feature moves.
    event.preventDefault();
    stopDrag?.();
    canvas.style.cursor = 'grabbing';

    const geometry = event.features?.[0]?.geometry;
    // A shape may name the position that follows the pointer, so that it does not jump to where it was taken hold of.
    const { anchorLon, anchorLat } = event.features?.[0]?.properties ?? {};
    const anchor =
      typeof anchorLon === 'number' && typeof anchorLat === 'number'
        ? map.project([anchorLon, anchorLat])
        : geometry?.type === 'Point'
          ? map.project(geometry.coordinates as [number, number])
          : event.point;
    const offset = { x: event.point.x - anchor.x, y: event.point.y - anchor.y };
    let latest: LatLon | undefined;
    /** Where it was last put: only a feature that moved has an end. */
    let last: LatLon | undefined;
    let frame = 0;
    const flush = () => {
      frame = 0;
      if (latest) listener(index, latest);
      latest = undefined;
    };
    const move = ({ point }: MapMouseEvent | MapLayerTouchEvent) => {
      const lngLat = map.unproject([point.x - offset.x, point.y - offset.y]);
      latest = { lat: lngLat.lat, lon: wrapLongitude(lngLat.lng) };
      last = latest;
      frame ||= requestAnimationFrame(flush);
    };
    // Stops the page scrolling under a finger that is dragging.
    const holdPage = (touch: Event) => touch.preventDefault();
    const stop = () => {
      cancelAnimationFrame(frame);
      flush();
      map.off('mousemove', move);
      map.off('touchmove', move);
      canvas.removeEventListener('touchmove', holdPage);
      // The window hears a release that happens outside the map.
      for (const type of ['pointerup', 'pointercancel', 'touchend']) window.removeEventListener(type, stop);
      canvas.style.cursor = '';
      stopDrag = undefined;
      if (last) onEnd?.(index, last);
    };
    map.on('mousemove', move);
    map.on('touchmove', move);
    canvas.addEventListener('touchmove', holdPage, { passive: false });
    for (const type of ['pointerup', 'pointercancel', 'touchend']) window.addEventListener(type, stop);
    stopDrag = stop;
  };

  const hover = () => {
    // Not "grab": the map itself already shows that everywhere.
    if (!stopDrag) canvas.style.cursor = 'move';
  };
  const leave = () => {
    if (!stopDrag) canvas.style.cursor = '';
  };
  map.on('mousedown', layerId, start);
  map.on('touchstart', layerId, start);
  map.on('mouseenter', layerId, hover);
  map.on('mouseleave', layerId, leave);

  return () => {
    stopDrag?.();
    map.off('mousedown', layerId, start);
    map.off('touchstart', layerId, start);
    map.off('mouseenter', layerId, hover);
    map.off('mouseleave', layerId, leave);
  };
}
