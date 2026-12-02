import { parseLatLon } from '../geo/parseLatLon';
import { type BasemapId, DEFAULT_BASEMAP } from '../map/basemaps';
import { decodeMapView, encodeMapView, type MapViewState } from '../map/mapViewParams';
import { formatPoint } from '../url/formatPoint';
import { GeoPath } from './GeoPath';
import { isTravelChoice, type TravelChoice } from './travelChoice';

/** Everything needed to show the page again exactly as it is. */
export interface ViewState extends MapViewState {
  route: GeoPath;
  mode: TravelChoice;
}

export const DEFAULT_VIEW_STATE: ViewState = {
  route: new GeoPath(),
  basemap: DEFAULT_BASEMAP,
  camera: null,
  mode: 'line',
};

/** Reads the URL fragment. Anything missing or invalid falls back to the default. */
export function decodeViewState(
  fragment: string,
  defaultMode: TravelChoice = 'line',
  defaultBasemap: BasemapId = DEFAULT_BASEMAP,
): ViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const points = (params.get('p') ?? '').split(';').flatMap((pair) => parseLatLon(pair) ?? []);
  const mode = params.get('mode');
  return {
    route: new GeoPath(points),
    ...decodeMapView(params, defaultBasemap),
    mode: isTravelChoice(mode) ? mode : defaultMode,
  };
}

/** Writes the URL fragment, without "#". Defaults are left out. */
export function encodeViewState(
  { route, basemap, camera, mode }: ViewState,
  defaultMode: TravelChoice = 'line',
  defaultBasemap: BasemapId = DEFAULT_BASEMAP,
): string {
  const parts: string[] = [];
  if (route.points.length > 0) parts.push(`p=${route.points.map(formatPoint).join(';')}`);
  if (mode !== defaultMode) parts.push(`mode=${mode}`);
  parts.push(...encodeMapView({ basemap, camera }, defaultBasemap));
  return parts.join('&');
}
