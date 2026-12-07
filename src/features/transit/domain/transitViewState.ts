import type { LatLon } from '../../../shared/geo/LatLon';
import { parseLatLon } from '../../../shared/geo/parseLatLon';
import { DEFAULT_BASEMAP } from '../../../shared/map/basemaps';
import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import { formatPoint } from '../../../shared/url/formatPoint';
import type { DayKind } from './transitDay';

export type TransitMode = 'reach' | 'trip';
/** Leaving now, leaving at a time, or arriving by one. */
export type TransitWhen = 'now' | 'leave' | 'arrive';
export const WHENS: readonly TransitWhen[] = ['now', 'leave', 'arrive'];

/** The time limits offered for the reach map, in minutes. */
export const LIMITS = [15, 30, 60, 90] as const;
export const DAY_KINDS: readonly DayKind[] = ['weekday', 'saturday', 'sunday'];
/** The longest walk to the first stop and from the last that can be chosen, in minutes, and the step between. */
export const WALK_RANGE = { min: 5, max: 60, step: 5 } as const;
/** How wide the window of a typical journey is, in minutes. */
export const TYPICAL_WINDOW = 30;

/** Everything needed to show the transit page again as it was. */
export interface TransitViewState extends MapViewState {
  mode: TransitMode;
  /** The start of the reach map, and A of a trip. */
  from: LatLon | null;
  to: LatLon | null;
  /** Now uses the time and kind of day it is now in the region, and leaves `day` and `at` as they were. */
  when: TransitWhen;
  day: DayKind;
  /** Minutes after midnight: when to leave, or to arrive by. */
  at: number;
  /** The longest walk to the first stop and from the last, in minutes. */
  walk: number;
  limit: number;
  /** The exact departure, rather than the typical over a window. */
  exact: boolean;
  /** Every transit line drawn on the map. */
  lines: boolean;
  /** Where the vehicles are now, and stops' departures as they are now due. */
  live: boolean;
}

export const EMPTY_TRANSIT: TransitViewState = {
  mode: 'reach',
  from: null,
  to: null,
  when: 'leave',
  day: 'weekday',
  // A morning commute: the busiest service and the question most people ask.
  at: 8 * 60,
  limit: 60,
  walk: 15,
  exact: false,
  lines: false,
  live: false,
  basemap: DEFAULT_BASEMAP,
  camera: null,
};

/** Which kind of day it is now in a time zone. Holidays count as the day of the week they fall on. */
export function dayKindNow(timeZone: string, now = Date.now()): DayKind {
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(new Date(now));
  return weekday === 'Sat' ? 'saturday' : weekday === 'Sun' ? 'sunday' : 'weekday';
}

/** "08:05" from 485 minutes; times past midnight wrap. */
export const clockOf = (minutes: number) => {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`;
};

/** Minutes after midnight from "HH:MM", or null. */
export function minutesOf(clock: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

export function decodeTransitView(fragment: string): TransitViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const day = params.get('day');
  const limit = Number(params.get('t'));
  const when = params.get('when');
  const walk = Number(params.get('walk'));
  return {
    mode: params.get('mode') === 'trip' ? 'trip' : 'reach',
    from: parseLatLon(params.get('from') ?? ''),
    to: parseLatLon(params.get('to') ?? ''),
    when: WHENS.includes(when as TransitWhen) ? (when as TransitWhen) : EMPTY_TRANSIT.when,
    day: DAY_KINDS.includes(day as DayKind) ? (day as DayKind) : EMPTY_TRANSIT.day,
    at: minutesOf(params.get('at') ?? '') ?? EMPTY_TRANSIT.at,
    limit: (LIMITS as readonly number[]).includes(limit) ? limit : EMPTY_TRANSIT.limit,
    walk:
      Number.isInteger(walk) && walk >= WALK_RANGE.min && walk <= WALK_RANGE.max && walk % WALK_RANGE.step === 0
        ? walk
        : EMPTY_TRANSIT.walk,
    exact: params.get('exact') === '1',
    lines: params.get('lines') === '1',
    live: params.get('live') === '1',
    ...decodeMapView(params),
  };
}

export function encodeTransitView(state: TransitViewState): string {
  const parts: string[] = [];
  if (state.mode !== 'reach') parts.push(`mode=${state.mode}`);
  if (state.from) parts.push(`from=${formatPoint(state.from)}`);
  if (state.to) parts.push(`to=${formatPoint(state.to)}`);
  if (state.when !== EMPTY_TRANSIT.when) parts.push(`when=${state.when}`);
  if (state.day !== EMPTY_TRANSIT.day) parts.push(`day=${state.day}`);
  if (state.at !== EMPTY_TRANSIT.at) parts.push(`at=${clockOf(state.at)}`);
  if (state.limit !== EMPTY_TRANSIT.limit) parts.push(`t=${state.limit}`);
  if (state.walk !== EMPTY_TRANSIT.walk) parts.push(`walk=${state.walk}`);
  if (state.exact) parts.push('exact=1');
  if (state.lines) parts.push('lines=1');
  if (state.live) parts.push('live=1');
  parts.push(...encodeMapView(state));
  return parts.join('&');
}
