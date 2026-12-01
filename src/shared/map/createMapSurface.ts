// Loaded with a dynamic import, so MapLibre is not part of a page's first download.
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { BASEMAPS, type BasemapId } from './basemaps';
import { MapLibreSurface } from './MapLibreSurface';
import type { MapSurface } from './MapSurface';

/** Continental US. */
const INITIAL_CENTER: [number, number] = [-98.5, 39.5];
const INITIAL_ZOOM = 3;

maplibregl.setWorkerUrl(workerUrl);

export function createMapSurface(container: HTMLElement, basemap: BasemapId): MapSurface {
  const map = new maplibregl.Map({
    container,
    style: BASEMAPS[basemap].style(),
    center: INITIAL_CENTER,
    zoom: INITIAL_ZOOM,
    // The page continues below the map, so scrolling must not be trapped by it.
    cooperativeGestures: true,
  });
  map.addControl(new maplibregl.NavigationControl(), 'top-right');
  return new MapLibreSurface(map, basemap);
}
