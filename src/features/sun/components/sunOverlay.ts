import type { Feature } from 'geojson';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import { badgeId } from '../../../shared/map/numberBadge';

/** The layer whose pin is dragged to move the place. */
export const SUN_PIN_LAYER_ID = 'sun-handle';

const NIGHT_COLOR = '#0a1630';
/** Each of the four depths of night adds this much. */
const NIGHT_OPACITY = 0.14;
export const SUN_COLOR = '#ffc21a';
export const MOON_COLOR = '#e8e6d8';

const point = ({ lat, lon }: LatLon, properties: Record<string, unknown>): Feature => ({
  type: 'Feature',
  properties,
  geometry: { type: 'Point', coordinates: [lon, lat] },
});

/** Night over the map, the points with the sun and the moon overhead, and the chosen place. */
export function sunOverlay(night: readonly Feature[], sun: LatLon, moon: LatLon, place: LatLon | null): MapOverlay {
  return {
    id: 'sun',
    data: {
      type: 'FeatureCollection',
      features: [
        ...night,
        point(sun, { kind: 'sun' }),
        point(moon, { kind: 'moon' }),
        ...(place ? [point(place, { kind: 'place', index: 0, badge: badgeId(1) })] : []),
      ],
    },
    layers: [
      {
        id: 'sun-night',
        type: 'fill',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': NIGHT_COLOR, 'fill-opacity': NIGHT_OPACITY },
      },
      {
        id: 'sun-bodies',
        type: 'circle',
        filter: ['in', ['get', 'kind'], ['literal', ['sun', 'moon']]],
        paint: {
          'circle-radius': ['match', ['get', 'kind'], 'sun', 13, 9],
          'circle-color': ['match', ['get', 'kind'], 'sun', SUN_COLOR, MOON_COLOR],
          'circle-stroke-color': ['match', ['get', 'kind'], 'sun', '#f08c00', '#4a5270'],
          'circle-stroke-width': 3,
        },
      },
      {
        id: 'sun-pin',
        type: 'symbol',
        filter: ['==', ['get', 'kind'], 'place'],
        layout: {
          'icon-image': ['get', 'badge'],
          'icon-anchor': 'bottom',
          'icon-offset': [0, 2],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      {
        id: SUN_PIN_LAYER_ID,
        type: 'circle',
        filter: ['==', ['get', 'kind'], 'place'],
        paint: { 'circle-radius': 22, 'circle-opacity': 0, 'circle-translate': [0, -18] },
      },
    ],
  };
}
