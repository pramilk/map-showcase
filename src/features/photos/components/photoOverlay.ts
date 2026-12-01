import type { Feature } from 'geojson';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import type { PhotoEntry } from '../domain/photoMap';

/** The layer whose dots are clicked and pointed at; `index` is the photo's place in the list. */
export const PHOTO_LAYER_ID = 'photo-dots';

/** A dot where each photo was taken, the chosen one larger, and the way between them in time order if asked. */
export function photoOverlay(
  photos: readonly PhotoEntry[],
  selected: number | null,
  route: readonly PhotoEntry[],
): MapOverlay {
  const position = ({ meta }: PhotoEntry) => [meta.lon ?? 0, meta.lat ?? 0];
  const line: Feature[] =
    route.length > 1
      ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route.map(position) } }]
      : [];
  const dots: Feature[] = photos.map((photo, index) => ({
    type: 'Feature',
    properties: { index, selected: index === selected },
    geometry: { type: 'Point', coordinates: position(photo) },
  }));
  return {
    id: 'photos',
    data: { type: 'FeatureCollection', features: [...line, ...dots] },
    layers: [
      {
        id: 'photo-route',
        type: 'line',
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-join': 'round' },
        paint: { 'line-color': '#1a73e8', 'line-width': 2.5, 'line-dasharray': [2, 1.5] },
      },
      {
        id: PHOTO_LAYER_ID,
        type: 'circle',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-color': ['case', ['get', 'selected'], '#b4460f', '#1a73e8'],
          'circle-radius': ['case', ['get', 'selected'], 10, 7],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
        },
      },
    ],
  };
}
