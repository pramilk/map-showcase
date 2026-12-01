import type { Feature } from 'geojson';
import type { LatLon } from '../../../shared/geo/LatLon';
import { moonIcon, SUN_ICON } from '../../../shared/map/bodyIcons';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import { badgeId } from '../../../shared/map/numberBadge';

/** The layer whose pin is dragged to move the place. */
export const SUN_PIN_LAYER_ID = 'sun-handle';

const NIGHT_COLOR = '#0a1630';
/** Each of the four depths of night adds this much. */
const NIGHT_OPACITY = 0.14;

const point = ({ lat, lon }: LatLon, properties: Record<string, unknown>): Feature => ({
  type: 'Feature',
  properties,
  geometry: { type: 'Point', coordinates: [lon, lat] },
});

/**
 * Night over the map, the sun and the moon where they are overhead (the moon in its phase), and the chosen place.
 * `moonPhase` is the moon's phase angle: 0 new, 180 full.
 */
export function sunOverlay(
  night: readonly Feature[],
  sun: LatLon,
  moon: LatLon,
  moonPhase: number,
  place: LatLon | null,
): MapOverlay {
  return {
    id: 'sun',
    data: {
      type: 'FeatureCollection',
      features: [
        ...night,
        point(sun, { kind: 'sun', icon: SUN_ICON }),
        point(moon, { kind: 'moon', icon: moonIcon(moonPhase) }),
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
        type: 'symbol',
        filter: ['in', ['get', 'kind'], ['literal', ['sun', 'moon']]],
        layout: { 'icon-image': ['get', 'icon'], 'icon-allow-overlap': true, 'icon-ignore-placement': true },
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
