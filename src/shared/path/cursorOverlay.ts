import type { LatLon } from '../geo/LatLon';
import type { MapOverlay } from '../map/MapSurface';

/** Marks the place on the path being described. Empty when there is none. */
export function cursorOverlay(point: LatLon | null): MapOverlay {
  return {
    id: 'path-cursor',
    data: {
      type: 'FeatureCollection',
      features: point
        ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [point.lon, point.lat] } }]
        : [],
    },
    layers: [
      {
        id: 'path-cursor-point',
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
