import type { Feature as MapFeature } from 'geojson';
import { type Feature, flattenGeometry } from '../../../shared/geodata/geoGeometry';
import type { MapOverlay } from '../../../shared/map/MapSurface';

const COLOR = '#1a73e8';
const SELECTED_COLOR = '#b4460f';

/** The layers whose shapes can be clicked, topmost first. */
export const GEO_LAYER_IDS = ['geo-point', 'geo-line', 'geo-fill'];

/** The features on the map, each part carrying its feature's number so a click can say which it was. */
export function geoOverlay(features: readonly Feature[], selected: number | null): MapOverlay {
  const parts = features.flatMap((feature, index) =>
    feature.geometry
      ? flattenGeometry(feature.geometry).map(
          (geometry) =>
            ({ type: 'Feature', properties: { index, selected: index === selected }, geometry }) as MapFeature,
        )
      : [],
  );
  const color = ['case', ['get', 'selected'], SELECTED_COLOR, COLOR] as unknown as string;
  return {
    id: 'geo',
    data: { type: 'FeatureCollection', features: parts },
    layers: [
      {
        id: 'geo-fill',
        type: 'fill',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': color, 'fill-opacity': ['case', ['get', 'selected'], 0.35, 0.18] },
      },
      {
        id: 'geo-line',
        type: 'line',
        filter: ['!=', ['geometry-type'], 'Point'],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': color, 'line-width': ['case', ['get', 'selected'], 4, 2.5] },
      },
      {
        id: 'geo-point',
        type: 'circle',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-color': color,
          'circle-radius': ['case', ['get', 'selected'], 9, 6],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
        },
      },
    ],
  };
}
