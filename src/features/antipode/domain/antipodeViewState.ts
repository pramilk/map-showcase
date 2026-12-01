// The page address: from=lat,lon, flipped=0 to hide the opposite land, with base and map.
import type { LatLon } from '../../../shared/geo/LatLon';
import { parseLatLon } from '../../../shared/geo/parseLatLon';
import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import { formatPoint } from '../../../shared/url/formatPoint';

export interface AntipodeViewState extends MapViewState {
  from: LatLon | null;
  /** Whether land is also drawn at its antipodes. */
  flipped: boolean;
}

export const EMPTY_ANTIPODE: AntipodeViewState = { from: null, flipped: true, basemap: 'bright', camera: null };

export function decodeAntipodeView(fragment: string): AntipodeViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  return {
    from: parseLatLon(params.get('from') ?? ''),
    flipped: params.get('flipped') !== '0',
    ...decodeMapView(params),
  };
}

export function encodeAntipodeView({ from, flipped, basemap, camera }: AntipodeViewState): string {
  const parts: string[] = [];
  if (from) parts.push(`from=${formatPoint(from)}`);
  if (!flipped) parts.push('flipped=0');
  parts.push(...encodeMapView({ basemap, camera }));
  return parts.join('&');
}
