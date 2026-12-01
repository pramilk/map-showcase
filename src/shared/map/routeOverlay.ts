import type { Feature } from 'geojson';
import type { ExpressionSpecification } from 'maplibre-gl';
import type { LatLon } from '../geo/LatLon';
import type { MapOverlay } from './MapSurface';
import { badgeId } from './numberBadge';

export interface MapPin {
  point: LatLon;
  /** What the pin says: a number, or a short mark such as "S". */
  label: string | number;
}

/** The layer hovered to ask about a place along the lines. */
export const ROUTE_HOVER_LAYER_ID = 'path-hover';
/** The layer whose features are dragged to move a pin; each carries its `index` among the pins. */
export const ROUTE_HANDLE_LAYER_ID = 'path-handle';
/** The usual blue of a route, as the --route-line token; map paint cannot read CSS variables. */
const COLOR = '#1a73e8';

/** Keeps each step the short way round, so a line over the antimeridian is not drawn across the world. */
function unwrapped(points: readonly LatLon[]): [number, number][] {
  let previous: number | undefined;
  return points.map(({ lat, lon }) => {
    const next = previous === undefined ? lon : lon - Math.round((lon - previous) / 360) * 360;
    previous = next;
    return [next, lat];
  });
}

/** Only the lines that are the route now; a faded one is not hovered or measured. */
const CURRENT_LINE: ExpressionSpecification = [
  'all',
  ['==', ['geometry-type'], 'LineString'],
  ['!=', ['get', 'faded'], true],
];

/**
 * The lines of a route with labelled, draggable pins. Faded lines are drawn beneath, for a route that is about to be
 * replaced: they show where it was until the new one is found.
 */
export function routeOverlay(
  lines: readonly (readonly LatLon[])[],
  pins: readonly MapPin[],
  faded: readonly (readonly LatLon[])[] = [],
): MapOverlay {
  const lineFeatures: Feature[] = [
    ...faded.map(
      (line): Feature => ({
        type: 'Feature',
        properties: { faded: true },
        geometry: { type: 'LineString', coordinates: unwrapped(line) },
      }),
    ),
    ...lines.map(
      (line): Feature => ({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: unwrapped(line) },
      }),
    ),
  ];
  const pinFeatures: Feature[] = pins.map(({ point, label }, index) => ({
    type: 'Feature',
    properties: { index, badge: badgeId(label) },
    geometry: { type: 'Point', coordinates: [point.lon, point.lat] },
  }));
  return {
    id: 'path',
    data: { type: 'FeatureCollection', features: [...lineFeatures, ...pinFeatures] },
    layers: [
      {
        // The route as it was, beneath everything else, until its replacement is found.
        id: 'path-faded',
        type: 'line',
        filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'faded'], true]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': COLOR, 'line-width': 4, 'line-opacity': 0.4 },
      },
      {
        id: 'path-casing',
        type: 'line',
        filter: CURRENT_LINE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.9 },
      },
      {
        id: 'path-line',
        type: 'line',
        filter: CURRENT_LINE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': COLOR, 'line-width': 3.5 },
      },
      {
        // Unseen and wide, so the line is easy to point at.
        id: ROUTE_HOVER_LAYER_ID,
        type: 'line',
        filter: CURRENT_LINE,
        paint: { 'line-width': 18, 'line-opacity': 0 },
      },
      {
        id: 'path-points',
        type: 'symbol',
        filter: ['==', ['geometry-type'], 'Point'],
        layout: {
          'icon-image': ['get', 'badge'],
          'icon-anchor': 'bottom',
          // The tip, not the shadow's edge, sits on the place.
          'icon-offset': [0, 2],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      {
        // Unseen, and larger than the dot, so it is easy to grab with a finger.
        id: ROUTE_HANDLE_LAYER_ID,
        type: 'circle',
        filter: ['==', ['geometry-type'], 'Point'],
        // Centred on the pin's body, and reaching down to its tip.
        paint: { 'circle-radius': 22, 'circle-opacity': 0, 'circle-translate': [0, -18] },
      },
    ],
  };
}
