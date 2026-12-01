import { parseLatLon } from '../../../shared/geo/parseLatLon';
import { type BasemapId, DEFAULT_BASEMAP, isBasemapId } from '../../../shared/map/basemaps';
import { formatCamera, parseCamera } from '../../../shared/map/cameraParam';
import type { MapCamera } from '../../../shared/map/MapCamera';
import { DistanceRoute } from './DistanceRoute';
import { DEFAULT_UNIT, type DistanceUnit, isDistanceUnit } from './distanceUnits';

/** Everything needed to show the page again exactly as it is. */
export interface ViewState {
  route: DistanceRoute;
  unit: DistanceUnit;
  basemap: BasemapId;
  camera: MapCamera | null;
}

export const DEFAULT_VIEW_STATE: ViewState = {
  route: new DistanceRoute(),
  unit: DEFAULT_UNIT,
  basemap: DEFAULT_BASEMAP,
  camera: null,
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
    camera: parseCamera(params.get('map')),
  };
}

/** Writes the URL fragment, without "#". Defaults are left out. */
export function encodeViewState({ route, unit, basemap, camera }: ViewState): string {
  const parts: string[] = [];
  if (route.points.length > 0) {
    const pairs = route.points.map(
      ({ lat, lon }) => `${lat.toFixed(COORDINATE_DECIMALS)},${lon.toFixed(COORDINATE_DECIMALS)}`,
    );
    parts.push(`p=${pairs.join(';')}`);
  }
  if (unit !== DEFAULT_UNIT) parts.push(`u=${unit}`);
  if (basemap !== DEFAULT_BASEMAP) parts.push(`base=${basemap}`);
  if (camera) parts.push(`map=${formatCamera(camera)}`);
  return parts.join('&');
}
