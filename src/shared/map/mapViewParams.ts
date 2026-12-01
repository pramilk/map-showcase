import { type BasemapId, DEFAULT_BASEMAP, isBasemapId } from './basemaps';
import { formatCamera, parseCamera } from './cameraParam';
import type { MapCamera } from './MapCamera';

/** The part of a page address that says how the map looks. */
export interface MapViewState {
  basemap: BasemapId;
  camera: MapCamera | null;
}

export function decodeMapView(params: URLSearchParams): MapViewState {
  const basemap = params.get('base');
  return { basemap: isBasemapId(basemap) ? basemap : DEFAULT_BASEMAP, camera: parseCamera(params.get('map')) };
}

/** The fragment parts for the map; the default style is left out. */
export function encodeMapView({ basemap, camera }: MapViewState): string[] {
  const parts: string[] = [];
  if (basemap !== DEFAULT_BASEMAP) parts.push(`base=${basemap}`);
  if (camera) parts.push(`map=${formatCamera(camera)}`);
  return parts;
}
