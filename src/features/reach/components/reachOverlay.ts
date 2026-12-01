import type { Feature } from 'geojson';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import { badgeId } from '../../../shared/map/numberBadge';
import { REACH_STYLES } from '../domain/reachModes';
import type { Reach } from '../services/ReachCalculator';

/** The layer whose pin is dragged to move the starting place. */
export const REACH_PIN_LAYER_ID = 'reach-handle';

/** The areas, largest first so smaller ones stay visible, and the starting pin. */
export function reachOverlay(origin: LatLon | null, areas: readonly Reach[]): MapOverlay {
  const shapes: Feature[] = [...areas]
    .sort((a, b) => b.squareMetres - a.squareMetres)
    .map(({ mode, shape }) => ({
      type: 'Feature',
      properties: { mode, color: REACH_STYLES[mode].color },
      geometry: shape,
    }));
  const pin: Feature[] = origin
    ? [
        {
          type: 'Feature',
          properties: { index: 0, badge: badgeId('S') },
          geometry: { type: 'Point', coordinates: [origin.lon, origin.lat] },
        },
      ]
    : [];
  return {
    id: 'reach',
    data: { type: 'FeatureCollection', features: [...shapes, ...pin] },
    layers: [
      {
        id: 'reach-fill',
        type: 'fill',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.16 },
      },
      {
        id: 'reach-line',
        type: 'line',
        filter: ['==', ['geometry-type'], 'Polygon'],
        layout: { 'line-join': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': 2.5 },
      },
      {
        id: 'reach-pin',
        type: 'symbol',
        filter: ['==', ['geometry-type'], 'Point'],
        layout: {
          'icon-image': ['get', 'badge'],
          'icon-anchor': 'bottom',
          'icon-offset': [0, 2],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      {
        id: REACH_PIN_LAYER_ID,
        type: 'circle',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': 22, 'circle-opacity': 0, 'circle-translate': [0, -18] },
      },
    ],
  };
}
