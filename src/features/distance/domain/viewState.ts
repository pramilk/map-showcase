import { parseLatLon } from '../../../shared/geo/parseLatLon';
import { type BasemapId, DEFAULT_BASEMAP, isBasemapId } from '../../../shared/map/basemaps';
import { DistanceRoute } from './DistanceRoute';
import { DEFAULT_UNIT, type DistanceUnit, isDistanceUnit } from './distanceUnits';

export interface ViewState {
  route: DistanceRoute;
  unit: DistanceUnit;
  basemap: BasemapId;
}

export const DEFAULT_VIEW_STATE: ViewState = {
  route: new DistanceRoute(),
  unit: DEFAULT_UNIT,
  basemap: DEFAULT_BASEMAP,
};

const COORDINATE_DECIMALS = 5;

/** Reads the URL fragment. Anything missing or invalid falls back to the default. */
export function decodeViewState(fragment: string): ViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const points = (params.get('p') ?? '').split(';').flatMap((pair) => parseLatLon(pair) ?? []);
  const unit = params.get('u');
  const basemap = params.get('base');
  return {
    route: new DistanceRoute(points),
    unit: isDistanceUnit(unit) ? unit : DEFAULT_UNIT,
    basemap: isBasemapId(basemap) ? basemap : DEFAULT_BASEMAP,
  };
}

/** Writes the URL fragment, without "#". Defaults are left out. */
export function encodeViewState({ route, unit, basemap }: ViewState): string {
  const parts: string[] = [];
  if (route.points.length > 0) {
    const pairs = route.points.map(
      ({ lat, lon }) => `${lat.toFixed(COORDINATE_DECIMALS)},${lon.toFixed(COORDINATE_DECIMALS)}`,
    );
    parts.push(`p=${pairs.join(';')}`);
  }
  if (unit !== DEFAULT_UNIT) parts.push(`u=${unit}`);
  if (basemap !== DEFAULT_BASEMAP) parts.push(`base=${basemap}`);
  return parts.join('&');
}
