import type { Feature } from 'geojson';
import type { LatLon } from '../../../shared/geo/LatLon';
import { moonIcon, SUN_ICON } from '../../../shared/map/bodyIcons';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import { badgeId } from '../../../shared/map/numberBadge';

/** The layer whose pin is dragged to move the place. */
export const ECLIPSE_PIN_LAYER_ID = 'eclipse-handle';

/** Where the sun and the moon are overhead at the moment shown, and the moon's phase angle (0 new, 180 full). */
export interface Bodies {
  sun: LatLon;
  moon: LatLon;
  moonPhase: number;
}

const bodyPoint = ({ lat, lon }: LatLon, kind: string, icon: string): Feature => ({
  type: 'Feature',
  properties: { kind, icon },
  geometry: { type: 'Point', coordinates: [lon, lat] },
});

/**
 * The eclipse's zones, path and greatest point, with the chosen place over them, and the sun and the moon where they
 * are overhead at the greatest eclipse. At a solar eclipse the dark moon is in front of the sun.
 */
export function eclipseOverlay(
  shapes: readonly Feature[],
  place: LatLon | null,
  bodies?: Bodies | null,
  /** The shadow of one moment: it takes the place of the zones of the whole eclipse. */
  shadow?: readonly Feature[] | null,
): MapOverlay {
  const whole = shadow
    ? shapes.filter((shape) => !['zone', 'moon'].includes(String(shape.properties?.['kind'])))
    : shapes;
  // The moon after the sun, so that it is drawn over it.
  const sky: Feature[] = bodies
    ? [bodyPoint(bodies.sun, 'sun', SUN_ICON), bodyPoint(bodies.moon, 'moon', moonIcon(bodies.moonPhase))]
    : [];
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
    data: { type: 'FeatureCollection', features: [...whole, ...(shadow ?? []), ...sky, ...pin] },
    layers: [
      // Each zone covers the deeper ones inside it, so they darken step by step.
      {
        id: 'eclipse-zones',
        type: 'fill',
        filter: kind('zone'),
        paint: { 'fill-color': '#0a1630', 'fill-opacity': 0.12 },
      },
      {
        // The shadow of the moment being watched.
        id: 'eclipse-shadow',
        type: 'fill',
        filter: kind('shadow'),
        paint: { 'fill-color': '#0a1630', 'fill-opacity': 0.2 },
      },
      {
        id: 'eclipse-umbra',
        type: 'circle',
        filter: kind('umbra'),
        paint: {
          'circle-radius': 5,
          'circle-color': '#0a0f1c',
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
        },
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
        id: 'eclipse-bodies',
        type: 'symbol',
        filter: ['in', ['get', 'kind'], ['literal', ['sun', 'moon']]],
        layout: {
          'icon-image': ['get', 'icon'],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          // The order of the source: the moon is drawn after the sun, so over it.
          'symbol-z-order': 'source',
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
