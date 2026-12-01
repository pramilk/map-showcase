// The page address: from=lat,lon&d=2026-06-21&m=720, with base and map. Without d and m the page shows the present.
import type { LatLon } from '../../../shared/geo/LatLon';
import { parseLatLon } from '../../../shared/geo/parseLatLon';
import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import { formatPoint } from '../../../shared/url/formatPoint';

export const MINUTES_PER_DAY = 1440;

export interface Moment {
  /** "2026-06-21", in the place's time zone. */
  date: string;
  /** Minutes after local midnight. */
  minutes: number;
}

export interface SunViewState extends MapViewState {
  from: LatLon | null;
  /** The chosen moment; null follows the clock. */
  when: Moment | null;
}

export const EMPTY_SUN: SunViewState = { from: null, when: null, basemap: 'bright', camera: null };

export function isDate(date: string): boolean {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : Number.NaN;
  // Dates such as 30 February parse, but as another day.
  return !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(date);
}

export function decodeSunView(fragment: string): SunViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const date = params.get('d') ?? '';
  const minutes = Number(params.get('m') ?? Number.NaN);
  const timed = isDate(date) && Number.isInteger(minutes) && minutes >= 0 && minutes < MINUTES_PER_DAY;
  return {
    from: parseLatLon(params.get('from') ?? ''),
    when: timed ? { date, minutes } : null,
    ...decodeMapView(params),
  };
}

export function encodeSunView({ from, when, basemap, camera }: SunViewState): string {
  const parts: string[] = [];
  if (from) parts.push(`from=${formatPoint(from)}`);
  if (when) parts.push(`d=${when.date}`, `m=${when.minutes}`);
  parts.push(...encodeMapView({ basemap, camera }));
  return parts.join('&');
}
