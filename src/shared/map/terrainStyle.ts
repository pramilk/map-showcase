import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';
import type { ScaleUnit } from './MapSurface';

/** AWS Terrain Tiles, the same open elevation data the elevation tool reads. */
const DEM_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const OPENFREEMAP = 'https://tiles.openfreemap.org';
const FONT = ['Noto Sans Regular'];

/** Height in metres to colour: green lowland, tan hills, brown mountains, white peaks. */
export const RELIEF_COLORS: readonly (readonly [number, string])[] = [
  [-10, '#cfe3c7'],
  [0, '#c4dcb4'],
  [200, '#d5e2ae'],
  [500, '#e6e3a9'],
  [1000, '#e3cf98'],
  [1500, '#d4b48a'],
  [2000, '#c09a7e'],
  [3000, '#b49a8f'],
  [4000, '#e2dcd8'],
  [5000, '#fafafa'],
];

const reliefColor: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['elevation'],
  ...RELIEF_COLORS.flatMap(([metres, color]) => [metres, color]),
] as ExpressionSpecification;

const name: ExpressionSpecification = ['coalesce', ['get', 'name:latin'], ['get', 'name']];

/** The summit names, whose heights are rewritten to follow the distance unit. */
export const PEAK_LAYER_ID = 'terrain-peak';

/** A summit's name and its height, in metres or, with miles, in feet. The tiles give both. */
export function peakLabel(unit: ScaleUnit): ExpressionSpecification {
  const height = unit === 'imperial' ? ['get', 'ele_ft'] : ['get', 'ele'];
  const suffix = unit === 'imperial' ? ' ft' : ' m';
  return ['concat', '▲ ', ['coalesce', name, ''], '\n', ['to-string', height], suffix] as ExpressionSpecification;
}

const roadClass = (...classes: string[]): ExpressionSpecification => ['match', ['get', 'class'], classes, true, false];

/** A map of the shape of the land: height tints and hill shading under water, roads, paths and names. */
export const terrainStyle = (): StyleSpecification => ({
  version: 8,
  glyphs: `${OPENFREEMAP}/fonts/{fontstack}/{range}.pbf`,
  sources: {
    dem: {
      type: 'raster-dem',
      tiles: [DEM_TILES],
      encoding: 'terrarium',
      tileSize: 256,
      maxzoom: 15,
      attribution: '<a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a>',
    },
    openmaptiles: { type: 'vector', url: `${OPENFREEMAP}/planet` },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#f2efe6' } },
    { id: 'relief', type: 'color-relief', source: 'dem', paint: { 'color-relief-color': reliefColor } },
    {
      id: 'hillshade',
      type: 'hillshade',
      source: 'dem',
      paint: {
        'hillshade-exaggeration': 0.45,
        'hillshade-shadow-color': '#3d3a33',
        'hillshade-highlight-color': '#ffffff',
        'hillshade-accent-color': '#5a5040',
      },
    },
    {
      id: 'glacier',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'ice'],
      paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.6 },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      paint: { 'fill-color': '#9cc3dd' },
    },
    {
      id: 'waterway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'waterway',
      paint: { 'line-color': '#7fb0d3', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.5, 14, 2] },
    },
    {
      id: 'path',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: roadClass('path', 'track'),
      paint: { 'line-color': '#8a5a3c', 'line-width': 1.2, 'line-dasharray': [2, 1.5] },
    },
    {
      id: 'road-minor',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: roadClass('minor', 'service', 'tertiary'),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      // Faint and thin until close in: in a city the streets would otherwise hide the shape of the land.
      paint: {
        'line-color': '#ffffff',
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.35, 15, 0.8],
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.4, 14, 1, 16, 3.5],
      },
    },
    {
      id: 'road-major',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 5,
      filter: roadClass('motorway', 'trunk', 'primary', 'secondary'),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#eeb866',
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.6, 12, 0.75, 15, 0.95],
        // Main roads first; the lesser ones of the four only from close in.
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          5,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 0.6, 0],
          10,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 1.5, 0.6],
          14,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 3, 1.6],
          16,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 7, 5],
        ],
      },
    },
    {
      id: 'border',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'boundary',
      // Not every border carries these values, so missing ones are given.
      filter: [
        'all',
        ['<=', ['coalesce', ['get', 'admin_level'], 99], 4],
        ['!=', ['coalesce', ['get', 'maritime'], 0], 1],
      ],
      paint: {
        'line-color': '#7d6f86',
        'line-width': ['match', ['get', 'admin_level'], 2, 1.4, 0.8],
        'line-dasharray': [3, 2],
      },
    },
    {
      id: 'water-name',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'water_name',
      layout: { 'text-field': name, 'text-font': FONT, 'text-size': 12 },
      paint: { 'text-color': '#2f6690', 'text-halo-color': '#9cc3dd', 'text-halo-width': 1 },
    },
    {
      id: PEAK_LAYER_ID,
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'mountain_peak',
      minzoom: 9,
      filter: ['all', ['has', 'ele'], ['has', 'ele_ft']],
      layout: {
        'text-field': peakLabel('metric'),
        'text-font': FONT,
        'text-size': 11,
        'text-anchor': 'top',
      },
      paint: { 'text-color': '#4a3b2a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.2 },
    },
    {
      id: 'place',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      filter: ['match', ['get', 'class'], ['city', 'town', 'village', 'country', 'state'], true, false],
      layout: {
        'text-field': name,
        'text-font': FONT,
        'text-size': ['match', ['get', 'class'], 'country', 14, 'city', 14, 'town', 12, 11],
        'symbol-sort-key': ['get', 'rank'],
      },
      paint: { 'text-color': '#2b2b2b', 'text-halo-color': '#ffffff', 'text-halo-width': 1.4 },
    },
  ],
});
