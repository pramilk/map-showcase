import type { LatLon } from '../../../shared/geo/LatLon';
import type { MapOverlay } from '../../../shared/map/MapSurface';

/** Marks on the map where the pointer is on the chart. An empty overlay when it is nowhere. */
export function profileCursorOverlay(point: LatLon | null): MapOverlay {
  return {
    id: 'profile-cursor',
    data: {
      type: 'FeatureCollection',
      features: point
        ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [point.lon, point.lat] } }]
        : [],
    },
    layers: [
      {
        id: 'profile-cursor-point',
        type: 'circle',
        paint: {
          'circle-color': '#ffffff',
          'circle-radius': 6,
          'circle-stroke-color': '#14231e',
          'circle-stroke-width': 3,
        },
      },
    ],
  };
}
