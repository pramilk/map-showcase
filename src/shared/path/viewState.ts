import { parseLatLon } from '../geo/parseLatLon';
import { DEFAULT_BASEMAP } from '../map/basemaps';
import { decodeMapView, encodeMapView, type MapViewState } from '../map/mapViewParams';
import { formatPoint } from '../url/formatPoint';
import { GeoPath } from './GeoPath';
import { DEFAULT_UNIT, type DistanceUnit, isDistanceUnit } from './distanceUnits';
import { isTravelChoice, type TravelChoice } from './travelChoice';

/** Everything needed to show the page again exactly as it is. */
export interface ViewState extends MapViewState {
  route: GeoPath;
  unit: DistanceUnit;
  mode: TravelChoice;
}

export const DEFAULT_VIEW_STATE: ViewState = {
  route: new GeoPath(),
  unit: DEFAULT_UNIT,
  basemap: DEFAULT_BASEMAP,
  camera: null,
  mode: 'line',
};

/** Reads the URL fragment. Anything missing or invalid falls back to the default. */
export function decodeViewState(fragment: string, defaultMode: TravelChoice = 'line'): ViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const points = (params.get('p') ?? '').split(';').flatMap((pair) => parseLatLon(pair) ?? []);
  const unit = params.get('u');
  const mode = params.get('mode');
  return {
    route: new GeoPath(points),
    unit: isDistanceUnit(unit) ? unit : DEFAULT_UNIT,
    ...decodeMapView(params),
    mode: isTravelChoice(mode) ? mode : defaultMode,
  };
}

/** Writes the URL fragment, without "#". Defaults are left out. */
export function encodeViewState(
  { route, unit, basemap, camera, mode }: ViewState,
  defaultMode: TravelChoice = 'line',
): string {
  const parts: string[] = [];
  if (route.points.length > 0) parts.push(`p=${route.points.map(formatPoint).join(';')}`);
  if (mode !== defaultMode) parts.push(`mode=${mode}`);
  if (unit !== DEFAULT_UNIT) parts.push(`u=${unit}`);
  parts.push(...encodeMapView({ basemap, camera }));
  return parts.join('&');
}
