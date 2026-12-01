import type { Feature } from 'geojson';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import { badgeId } from '../../../shared/map/numberBadge';

/** The layer whose pins are dragged: 0 is your place, 1 the opposite one. */
export const ANTIPODE_PIN_LAYER_ID = 'antipode-handle';

const FLIPPED_COLOR = '#b4460f';

/** The opposite land underneath, then the two pins. */
export function antipodeOverlay(from: LatLon | null, to: LatLon | null, land: readonly Feature[]): MapOverlay {
  const pins: Feature[] = [from, to].flatMap((point, index) =>
    point
      ? [
          {
            type: 'Feature' as const,
            properties: { index, badge: badgeId(index === 0 ? 'A' : 'B') },
            geometry: { type: 'Point' as const, coordinates: [point.lon, point.lat] },
          },
        ]
      : [],
  );
  return {
    id: 'antipode',
    data: { type: 'FeatureCollection', features: [...land, ...pins] },
    layers: [
      {
        id: 'antipode-land',
        type: 'fill',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': FLIPPED_COLOR, 'fill-opacity': 0.22, 'fill-outline-color': FLIPPED_COLOR },
      },
      {
        id: 'antipode-pins',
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
        id: ANTIPODE_PIN_LAYER_ID,
        type: 'circle',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': 22, 'circle-opacity': 0, 'circle-translate': [0, -18] },
      },
    ],
  };
}
