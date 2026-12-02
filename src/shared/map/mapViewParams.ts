import { type BasemapId, DEFAULT_BASEMAP, isBasemapId } from './basemaps';
import { formatCamera, parseCamera } from './cameraParam';
import type { MapCamera } from './MapCamera';

/** The part of a page address that says how the map looks. */
export interface MapViewState {
  basemap: BasemapId;
  camera: MapCamera | null;
}

/** `fallback` is the page's own default map style, used when the address names none. */
export function decodeMapView(params: URLSearchParams, fallback: BasemapId = DEFAULT_BASEMAP): MapViewState {
  const basemap = params.get('base');
  return { basemap: isBasemapId(basemap) ? basemap : fallback, camera: parseCamera(params.get('map')) };
}

/** The fragment parts for the map; the page's default style is left out. */
export function encodeMapView({ basemap, camera }: MapViewState, fallback: BasemapId = DEFAULT_BASEMAP): string[] {
  const parts: string[] = [];
  if (basemap !== fallback) parts.push(`base=${basemap}`);
  if (camera) parts.push(`map=${formatCamera(camera)}`);
  return parts;
}
