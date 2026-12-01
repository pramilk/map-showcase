import type { StyleSpecification } from 'maplibre-gl';

interface Basemap {
  label: string;
  style: () => string | StyleSpecification;
}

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
  bright: { label: 'Streets', style: () => 'https://tiles.openfreemap.org/styles/bright' },
  none: { label: 'None (private)', style: offlineStyle },
} satisfies Record<string, Basemap>;

export type BasemapId = keyof typeof BASEMAPS;

export const DEFAULT_BASEMAP: BasemapId = 'bright';

export const isBasemapId = (value: unknown): value is BasemapId =>
  typeof value === 'string' && Object.hasOwn(BASEMAPS, value);
