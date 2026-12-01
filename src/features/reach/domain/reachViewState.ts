import type { LatLon } from '../../../shared/geo/LatLon';
import { parseLatLon } from '../../../shared/geo/parseLatLon';
import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import { DEFAULT_UNIT, type DistanceUnit, isDistanceUnit } from '../../../shared/path/distanceUnits';
import { isTravelMode, type TravelMode } from '../../../shared/routing/travelModes';
import { formatPoint } from '../../../shared/url/formatPoint';
import { DEFAULT_MINUTES, MAX_MINUTES, MIN_MINUTES, REACH_MODES } from './reachModes';

/** Everything needed to show the travel time page again as it was. */
export interface ReachViewState extends MapViewState {
  origin: LatLon | null;
  minutes: number;
  modes: readonly TravelMode[];
  unit: DistanceUnit;
}

export const EMPTY_REACH: ReachViewState = {
  origin: null,
  minutes: DEFAULT_MINUTES,
  // All of them, so the areas can be compared at once.
  modes: REACH_MODES,
  unit: DEFAULT_UNIT,
  basemap: 'bright',
  camera: null,
};

/** Modes in the order shown, without repeats. */
export const orderedModes = (modes: readonly TravelMode[]): TravelMode[] =>
  REACH_MODES.filter((mode) => modes.includes(mode));

export function decodeReachView(fragment: string): ReachViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const minutes = Number(params.get('t'));
  const modes = orderedModes((params.get('by') ?? '').split(',').filter(isTravelMode));
  const unit = params.get('u');
  return {
    origin: parseLatLon(params.get('from') ?? ''),
    minutes: Number.isInteger(minutes) && minutes >= MIN_MINUTES && minutes <= MAX_MINUTES ? minutes : DEFAULT_MINUTES,
    modes: modes.length > 0 ? modes : EMPTY_REACH.modes,
    unit: isDistanceUnit(unit) ? unit : DEFAULT_UNIT,
    ...decodeMapView(params),
  };
}

export function encodeReachView({ origin, minutes, modes, unit, basemap, camera }: ReachViewState): string {
  const parts: string[] = [];
  if (origin) parts.push(`from=${formatPoint(origin)}`);
  if (minutes !== DEFAULT_MINUTES) parts.push(`t=${minutes}`);
  if (modes.join() !== EMPTY_REACH.modes.join()) parts.push(`by=${modes.join(',')}`);
  if (unit !== DEFAULT_UNIT) parts.push(`u=${unit}`);
  parts.push(...encodeMapView({ basemap, camera }));
  return parts.join('&');
}
