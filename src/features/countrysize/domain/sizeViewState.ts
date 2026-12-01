// The page address: c=304:-4,2;180 (a country at a middle, or at home), with base and map.
import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import { COLORS, MAX_CENTRE_LAT, type Placed } from './countrySize';

export const MAX_PLACED = COLORS.length;

export interface SizeViewState extends MapViewState {
  placed: readonly Placed[];
}

export const EMPTY_SIZE: SizeViewState = { placed: [], basemap: 'positron', camera: null };

function decodePlaced(text: string): Placed | null {
  const [id = '', where] = text.split(':');
  if (!/^[a-z0-9-]{1,20}$/i.test(id)) return null;
  if (where === undefined) return { id, centre: null };
  const [lon, lat] = where.split(',').map(Number);
  const valid = Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon ?? 999) <= 180;
  return valid && Math.abs(lat ?? 999) <= MAX_CENTRE_LAT ? { id, centre: [lon as number, lat as number] } : null;
}

export function decodeSizeView(fragment: string): SizeViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const placed = (params.get('c') ?? '').split(';').flatMap((text) => decodePlaced(text) ?? []);
  const view = decodeMapView(params);
  return {
    placed: placed.slice(0, MAX_PLACED),
    ...view,
    basemap: params.has('base') ? view.basemap : EMPTY_SIZE.basemap,
  };
}

export function encodeSizeView({ placed, basemap, camera }: SizeViewState): string {
  const parts: string[] = [];
  if (placed.length > 0) {
    const written = placed.map(({ id, centre }) =>
      centre ? `${id}:${centre.map((value) => Math.round(value * 10) / 10).join(',')}` : id,
    );
    parts.push(`c=${written.join(';')}`);
  }
  if (basemap !== EMPTY_SIZE.basemap) parts.push(`base=${basemap}`);
  parts.push(...encodeMapView({ basemap: 'bright', camera }));
  return parts.join('&');
}
