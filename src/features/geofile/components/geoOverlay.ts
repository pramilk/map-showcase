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

/** The feature pointed at in the list or on the map, drawn again on top so that it stands out. */
export function geoHighlight(feature: Feature | undefined): MapOverlay {
  const parts = feature?.geometry
    ? flattenGeometry(feature.geometry).map((geometry) => ({ type: 'Feature', properties: {}, geometry }) as MapFeature)
    : [];
  return {
    id: 'geo-highlight',
    data: { type: 'FeatureCollection', features: parts },
    layers: [
      {
        id: 'geo-highlight-fill',
        type: 'fill',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': SELECTED_COLOR, 'fill-opacity': 0.4 },
      },
      {
        id: 'geo-highlight-line',
        type: 'line',
        filter: ['!=', ['geometry-type'], 'Point'],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': SELECTED_COLOR, 'line-width': 5 },
      },
      {
        id: 'geo-highlight-point',
        type: 'circle',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-color': SELECTED_COLOR,
          'circle-radius': 11,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 3,
        },
      },
    ],
  };
}
