import type { Feature } from 'geojson';
import { interpolateGreatCircle } from '../../../shared/geo/geodesy';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import type { DistanceRoute } from '../domain/DistanceRoute';

/** The layer whose features are dragged to move a point. */
export const ROUTE_HANDLE_LAYER_ID = 'distance-route-handle';
const SEGMENTS_PER_LEG = 64;
/** The survey orange of the --route token; map paint cannot read CSS variables. */
const COLOR = '#c2490f';

/** Keeps each step the short way round, so a leg over the antimeridian is not drawn across the world. */
function unwrapped(points: readonly LatLon[]): [number, number][] {
  let previous: number | undefined;
  return points.map(({ lat, lon }) => {
    const next = previous === undefined ? lon : lon - Math.round((lon - previous) / 360) * 360;
    previous = next;
    return [next, lat];
  });
}

export function routeOverlay(route: DistanceRoute): MapOverlay {
  const lines: Feature[] = route.legs.map((leg) => ({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: unwrapped(interpolateGreatCircle(leg.from, leg.to, SEGMENTS_PER_LEG)),
    },
  }));
  const points: Feature[] = route.points.map(({ lat, lon }, index) => ({
    type: 'Feature',
    properties: { index },
    geometry: { type: 'Point', coordinates: [lon, lat] },
  }));
  return {
    id: 'distance-route',
    data: { type: 'FeatureCollection', features: [...lines, ...points] },
    layers: [
      {
        id: 'distance-route-casing',
        type: 'line',
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.9 },
      },
      {
        id: 'distance-route-line',
        type: 'line',
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': COLOR, 'line-width': 3.5 },
      },
      {
        id: 'distance-route-points',
        type: 'circle',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-color': COLOR,
          'circle-radius': 7,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 3,
        },
      },
      {
        // Unseen, and larger than the dot, so it is easy to grab with a finger.
        id: ROUTE_HANDLE_LAYER_ID,
        type: 'circle',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': 18, 'circle-opacity': 0 },
      },
    ],
  };
}
