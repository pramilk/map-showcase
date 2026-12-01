import type { Feature } from 'geojson';
import type { LatLon } from '../geo/LatLon';
import type { MapOverlay } from '../map/MapSurface';
import type { GeoPath } from './GeoPath';
import { type DrawnLeg, straightLegs } from './PathGeometry';

/** The layer hovered to ask about a place along the path. */
export const PATH_HOVER_LAYER_ID = 'path-hover';
/** The layer whose features are dragged to move a point. */
export const PATH_HANDLE_LAYER_ID = 'path-handle';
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

export function pathOverlay(route: GeoPath, legs: readonly DrawnLeg[] = straightLegs(route)): MapOverlay {
  const lines: Feature[] = legs.map((leg) => ({
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: unwrapped(leg.line) },
  }));
  const points: Feature[] = route.points.map(({ lat, lon }, index) => ({
    type: 'Feature',
    properties: { index },
    geometry: { type: 'Point', coordinates: [lon, lat] },
  }));
  return {
    id: 'path',
    data: { type: 'FeatureCollection', features: [...lines, ...points] },
    layers: [
      {
        id: 'path-casing',
        type: 'line',
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.9 },
      },
      {
        id: 'path-line',
        type: 'line',
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': COLOR, 'line-width': 3.5 },
      },
      {
        // Unseen and wide, so the line is easy to point at.
        id: PATH_HOVER_LAYER_ID,
        type: 'line',
        filter: ['==', ['geometry-type'], 'LineString'],
        paint: { 'line-width': 18, 'line-opacity': 0 },
      },
      {
        // Numbered to match the list beside the map.
        id: 'path-points',
        type: 'symbol',
        filter: ['==', ['geometry-type'], 'Point'],
        layout: {
          'icon-image': ['concat', 'badge-', ['to-string', ['+', ['get', 'index'], 1]]],
          'icon-anchor': 'bottom',
          // The tip, not the shadow's edge, sits on the place.
          'icon-offset': [0, 2],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      {
        // Unseen, and larger than the dot, so it is easy to grab with a finger.
        id: PATH_HANDLE_LAYER_ID,
        type: 'circle',
        filter: ['==', ['geometry-type'], 'Point'],
        // Centred on the pin's body, and reaching down to its tip.
        paint: { 'circle-radius': 22, 'circle-opacity': 0, 'circle-translate': [0, -18] },
      },
    ],
  };
}
