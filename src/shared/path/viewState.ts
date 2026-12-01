import { parseLatLon } from '../geo/parseLatLon';
import { type BasemapId, DEFAULT_BASEMAP, isBasemapId } from '../map/basemaps';
import { formatCamera, parseCamera } from '../map/cameraParam';
import type { MapCamera } from '../map/MapCamera';
import { GeoPath } from './GeoPath';
import { DEFAULT_UNIT, type DistanceUnit, isDistanceUnit } from './distanceUnits';
import { isTravelChoice, type TravelChoice } from './travelChoice';

/** Everything needed to show the page again exactly as it is. */
export interface ViewState {
  route: GeoPath;
  unit: DistanceUnit;
  basemap: BasemapId;
  camera: MapCamera | null;
  mode: TravelChoice;
}

export const DEFAULT_VIEW_STATE: ViewState = {
  route: new GeoPath(),
  unit: DEFAULT_UNIT,
  basemap: DEFAULT_BASEMAP,
  camera: null,
  mode: 'line',
};

const COORDINATE_DECIMALS = 5;

/** Reads the URL fragment. Anything missing or invalid falls back to the default. */
export function decodeViewState(fragment: string, defaultMode: TravelChoice = 'line'): ViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const points = (params.get('p') ?? '').split(';').flatMap((pair) => parseLatLon(pair) ?? []);
  const unit = params.get('u');
  const basemap = params.get('base');
  const mode = params.get('mode');
  return {
    route: new GeoPath(points),
    unit: isDistanceUnit(unit) ? unit : DEFAULT_UNIT,
    basemap: isBasemapId(basemap) ? basemap : DEFAULT_BASEMAP,
    camera: parseCamera(params.get('map')),
    mode: isTravelChoice(mode) ? mode : defaultMode,
  };
}

/** Writes the URL fragment, without "#". Defaults are left out. */
export function encodeViewState(
  { route, unit, basemap, camera, mode }: ViewState,
  defaultMode: TravelChoice = 'line',
): string {
  const parts: string[] = [];
  if (route.points.length > 0) {
    const pairs = route.points.map(
      ({ lat, lon }) => `${lat.toFixed(COORDINATE_DECIMALS)},${lon.toFixed(COORDINATE_DECIMALS)}`,
    );
    parts.push(`p=${pairs.join(';')}`);
  }
  if (mode !== defaultMode) parts.push(`mode=${mode}`);
  if (unit !== DEFAULT_UNIT) parts.push(`u=${unit}`);
  if (basemap !== DEFAULT_BASEMAP) parts.push(`base=${basemap}`);
  if (camera) parts.push(`map=${formatCamera(camera)}`);
  return parts.join('&');
}
