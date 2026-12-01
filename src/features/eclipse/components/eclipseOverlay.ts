import type { Feature } from 'geojson';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import { badgeId } from '../../../shared/map/numberBadge';

/** The layer whose pin is dragged to move the place. */
export const ECLIPSE_PIN_LAYER_ID = 'eclipse-handle';

/** The eclipse's zones, path and greatest point, with the chosen place over them. */
export function eclipseOverlay(shapes: readonly Feature[], place: LatLon | null): MapOverlay {
  const pin: Feature[] = place
    ? [
        {
          type: 'Feature',
          properties: { kind: 'place', index: 0, badge: badgeId(1) },
          geometry: { type: 'Point', coordinates: [place.lon, place.lat] },
        },
      ]
    : [];
  const kind = (name: string) => ['==', ['get', 'kind'], name] as ['==', ['get', string], string];
  return {
    id: 'eclipse',
    data: { type: 'FeatureCollection', features: [...shapes, ...pin] },
    layers: [
      // Each zone covers the deeper ones inside it, so they darken step by step.
      {
        id: 'eclipse-zones',
        type: 'fill',
        filter: kind('zone'),
        paint: { 'fill-color': '#0a1630', 'fill-opacity': 0.12 },
      },
      {
        id: 'eclipse-moon',
        type: 'fill',
        filter: kind('moon'),
        paint: { 'fill-color': '#0a1630', 'fill-opacity': 0.2 },
      },
      {
        id: 'eclipse-band',
        type: 'fill',
        filter: kind('band'),
        // Without edge smoothing, which would show a seam between one piece of the band and the next.
        paint: { 'fill-color': '#e8590c', 'fill-opacity': 0.55, 'fill-antialias': false },
      },
      {
        id: 'eclipse-centre',
        type: 'line',
        filter: kind('centre'),
        paint: { 'line-color': '#a33a00', 'line-width': 2 },
      },
      {
        id: 'eclipse-greatest',
        type: 'circle',
        filter: kind('greatest'),
        paint: {
          'circle-radius': 6,
          'circle-color': '#ffc21a',
          'circle-stroke-color': '#a33a00',
          'circle-stroke-width': 2,
        },
      },
      {
        id: 'eclipse-pin',
        type: 'symbol',
        filter: kind('place'),
        layout: {
          'icon-image': ['get', 'badge'],
          'icon-anchor': 'bottom',
          'icon-offset': [0, 2],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      {
        id: ECLIPSE_PIN_LAYER_ID,
        type: 'circle',
        filter: kind('place'),
        paint: { 'circle-radius': 22, 'circle-opacity': 0, 'circle-translate': [0, -18] },
      },
    ],
  };
}
