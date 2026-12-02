// Loaded with a dynamic import, so MapLibre is not part of a page's first download.
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { BASEMAPS } from './basemaps';
import { INITIAL_VIEW_META, parseInitialView } from './initialView';
import { MapLibreSurface } from './MapLibreSurface';
import './mapControls.css';
import type { MapOptions } from './MapOptions';
import type { MapSurface } from './MapSurface';
import { PortalControl } from './PortalControl';

/** Seattle, when the visitor's position is unknown. */
const DEFAULT_CENTER: [number, number] = [-122.33, 47.61];
/** A city and its surroundings: as close as a position from an IP address justifies. */
const INITIAL_ZOOM = 10;
/** The floating tool panel's width and margins, on screens wide enough to float it. */
const PANEL_INSET_PX = 384;
const PANEL_FLOATS_FROM_PX = 768;
const SCALE_WIDTH_PX = 120;

maplibregl.setWorkerUrl(workerUrl);

export function createMapSurface(container: HTMLElement, options: MapOptions): MapSurface {
  const { basemap, scaleUnit, camera, panelBeside } = options;
  const meta = document.querySelector(`meta[name="${INITIAL_VIEW_META}"]`);
  const visitor = parseInitialView(meta?.getAttribute('content'));
  const start = camera ?? visitor;
  const map = new maplibregl.Map({
    container,
    style: BASEMAPS[basemap].style(),
    // The styles are known ones, so checking them again on every load is time spent for nothing.
    validateStyle: false,
    center: start ? [start.lon, start.lat] : DEFAULT_CENTER,
    zoom: camera?.zoom ?? INITIAL_ZOOM,
    bearing: camera?.bearing ?? 0,
    pitch: camera?.pitch ?? 0,
    // The mouse wheel zooms the map. On touch screens one finger still scrolls the page, so a phone user is not
    // trapped on a map that fills the screen.
    cooperativeGestures: window.matchMedia('(pointer: coarse)').matches,
  });
  // The camera describes the middle of the part of the map the panel does not cover.
  if (panelBeside && window.innerWidth >= PANEL_FLOATS_FROM_PX) map.setPadding({ left: PANEL_INSET_PX });
  map.addControl(new maplibregl.NavigationControl(), 'top-right');
  const slot = new PortalControl();
  map.addControl(slot, 'top-right');
  const scale = new maplibregl.ScaleControl({ unit: scaleUnit, maxWidth: SCALE_WIDTH_PX });
  // Added after the credits, so it stacks above them.
  map.addControl(scale, 'bottom-right');
  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12, className: 'path-popup' });
  return new MapLibreSurface(map, basemap, scale, slot.element, popup, scaleUnit);
}
