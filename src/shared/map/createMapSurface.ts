// Loaded with a dynamic import, so MapLibre is not part of a page's first download.
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { BASEMAPS, type BasemapId } from './basemaps';
import { INITIAL_VIEW_META, parseInitialView } from './initialView';
import { MapLibreSurface } from './MapLibreSurface';
import './mapControls.css';
import type { MapSurface, ScaleUnit } from './MapSurface';
import { PortalControl } from './PortalControl';

/** Continental US, when the visitor's position is unknown. */
const DEFAULT_CENTER: [number, number] = [-98.5, 39.5];
const DEFAULT_ZOOM = 3;
/** A city and its surroundings: as close as a position from an IP address justifies. */
const VISITOR_ZOOM = 10;
const SCALE_WIDTH_PX = 120;

maplibregl.setWorkerUrl(workerUrl);

export function createMapSurface(container: HTMLElement, basemap: BasemapId, unit: ScaleUnit): MapSurface {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const meta = document.querySelector(`meta[name="${INITIAL_VIEW_META}"]`);
  const visitor = parseInitialView(meta?.getAttribute('content'));
  const map = new maplibregl.Map({
    container,
    style: BASEMAPS[basemap].style(),
    center: visitor ? [visitor.lon, visitor.lat] : DEFAULT_CENTER,
    zoom: visitor ? VISITOR_ZOOM : DEFAULT_ZOOM,
    // The mouse wheel zooms the map. On touch screens one finger still scrolls the page, so a phone user is not
    // trapped on a map that fills the screen.
    cooperativeGestures: touch,
  });
  map.addControl(new maplibregl.NavigationControl(), 'top-right');
  const slot = new PortalControl();
  map.addControl(slot, 'top-right');
  const scale = new maplibregl.ScaleControl({ unit, maxWidth: SCALE_WIDTH_PX });
  // On narrow touch screens the credits cover the bottom edge.
  map.addControl(scale, touch ? 'top-left' : 'bottom-left');
  return new MapLibreSurface(map, basemap, scale, slot.element);
}
