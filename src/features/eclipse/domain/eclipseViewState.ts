// The page address: type=lunar, e=2026-08-12, from=lat,lon, with base and map.
import type { LatLon } from '../../../shared/geo/LatLon';
import { parseLatLon } from '../../../shared/geo/parseLatLon';
import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import { formatPoint } from '../../../shared/url/formatPoint';

export const FIRST_YEAR = 1950;
export const LAST_YEAR = 2100;

export type EclipseType = 'solar' | 'lunar';

export interface EclipseViewState extends MapViewState {
  type: EclipseType;
  /** The chosen eclipse, by the date of its greatest moment; null chooses the next one. */
  id: string | null;
  from: LatLon | null;
}

export const EMPTY_ECLIPSE: EclipseViewState = { type: 'solar', id: null, from: null, basemap: 'bright', camera: null };

/** The year of an eclipse's id, if it is one this page covers. */
export function yearOf(id: string): number | null {
  const year = /^(\d{4})-\d{2}-\d{2}$/.exec(id)?.[1];
  return year && Number(year) >= FIRST_YEAR && Number(year) <= LAST_YEAR ? Number(year) : null;
}

export function decodeEclipseView(fragment: string): EclipseViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const id = params.get('e') ?? '';
  return {
    type: params.get('type') === 'lunar' ? 'lunar' : 'solar',
    id: yearOf(id) === null ? null : id,
    from: parseLatLon(params.get('from') ?? ''),
    ...decodeMapView(params),
  };
}

export function encodeEclipseView({ type, id, from, basemap, camera }: EclipseViewState): string {
  const parts: string[] = [];
  if (type === 'lunar') parts.push('type=lunar');
  if (id) parts.push(`e=${id}`);
  if (from) parts.push(`from=${formatPoint(from)}`);
  parts.push(...encodeMapView({ basemap, camera }));
  return parts.join('&');
}
