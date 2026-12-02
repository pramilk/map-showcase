import type { StyleSpecification } from 'maplibre-gl';
import { terrainStyle } from './terrainStyle';

interface Basemap {
  label: string;
  style: () => string | StyleSpecification;
  /** Colors for the picker's thumbnail, sampled from the style. */
  swatch: { land: string; water: string; road: string };
}

const OPENFREEMAP = 'https://tiles.openfreemap.org/styles';

/** Natural Earth coastline served by this site, so "None" sends nothing to a third party. */
const offlineStyle = (): StyleSpecification => ({
  version: 8,
  sources: {
    coast: {
      type: 'geojson',
      data: new URL('/geo/coastline.json', window.location.origin).href,
      attribution: 'Natural Earth',
    },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#eef1ec' } },
    { id: 'coast', type: 'line', source: 'coast', paint: { 'line-color': '#7a8f85', 'line-width': 1 } },
  ],
});

/** Add a basemap by adding an entry here. */
export const BASEMAPS = {
  bright: {
    label: 'Bright',
    style: () => `${OPENFREEMAP}/bright`,
    swatch: { land: '#f8f4f0', water: '#aecfe2', road: '#e9ac77' },
  },
  positron: {
    label: 'Positron',
    style: () => `${OPENFREEMAP}/positron`,
    swatch: { land: '#f2f3f0', water: '#c2c8ca', road: '#d5d5d5' },
  },
  fiord: {
    label: 'Fiord',
    style: () => `${OPENFREEMAP}/fiord`,
    swatch: { land: '#45516e', water: '#38435c', road: '#5a6890' },
  },
  terrain: {
    label: 'Terrain',
    style: terrainStyle,
    swatch: { land: '#e3cf98', water: '#9cc3dd', road: '#8a5a3c' },
  },
  none: {
    label: 'None (private)',
    style: offlineStyle,
    swatch: { land: '#eef1ec', water: '#eef1ec', road: '#7a8f85' },
  },
} satisfies Record<string, Basemap>;

export type BasemapId = keyof typeof BASEMAPS;

export const DEFAULT_BASEMAP: BasemapId = 'bright';

export const isBasemapId = (value: unknown): value is BasemapId =>
  typeof value === 'string' && Object.hasOwn(BASEMAPS, value);
