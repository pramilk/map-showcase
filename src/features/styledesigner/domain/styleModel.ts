// A map style, and a design made on it: the colours and choices that are laid over a base style to give the one shown.
// A design is small (it goes in the page address); the style it makes is computed from it. No browser here.
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { colorText, firstColor, parseColor, type Rgba, shade } from './colors';

export const BASES = ['bright', 'positron', 'fiord', 'liberty'] as const;
export type BaseId = (typeof BASES)[number];
export const isBase = (value: unknown): value is BaseId => (BASES as readonly unknown[]).includes(value);
export const BASE_LABELS: Record<BaseId, string> = {
  bright: 'Bright',
  positron: 'Positron',
  fiord: 'Fiord',
  liberty: 'Liberty',
};

/** What a layer draws, in the words of a person who is restyling a map. */
export type GroupId =
  | 'land'
  | 'water'
  | 'parks'
  | 'buildings'
  | 'roads'
  | 'boundaries'
  | 'placeLabels'
  | 'roadLabels'
  | 'waterLabels'
  | 'poi'
  | 'other';

export const GROUP_LABELS: Record<GroupId, string> = {
  land: 'Land',
  water: 'Water',
  parks: 'Parks and woods',
  buildings: 'Buildings',
  roads: 'Roads',
  boundaries: 'Borders',
  placeLabels: 'Place names',
  roadLabels: 'Road names',
  waterLabels: 'Water names',
  poi: 'Points of interest',
  other: 'Other',
};

/** The groups whose layers can be hidden all at once. */
export const HIDEABLE: readonly GroupId[] = [
  'parks',
  'buildings',
  'roads',
  'boundaries',
  'placeLabels',
  'roadLabels',
  'waterLabels',
  'poi',
];

/** The colours a design sets for a whole group; "labels" is the text of every name. */
export const COLOR_GROUPS = ['land', 'water', 'parks', 'buildings', 'roads', 'boundaries', 'labels'] as const;
export type ColorGroup = (typeof COLOR_GROUPS)[number];
export const COLOR_GROUP_LABELS: Record<ColorGroup, string> = {
  land: 'Land',
  water: 'Water',
  parks: 'Parks',
  buildings: 'Buildings',
  roads: 'Roads',
  boundaries: 'Borders',
  labels: 'Names',
};

/** What is changed on one layer. */
export interface LayerEdit {
  color?: string;
  /** 0 to 1. */
  opacity?: number;
  /** A multiplier of the line width, or of the text size. */
  scale?: number;
  /** The outline round text. */
  halo?: string;
  hidden?: boolean;
}

/** A change to an edit; a value of undefined takes that setting away. */
export type EditChange = { [K in keyof LayerEdit]?: LayerEdit[K] | undefined };

export interface Design {
  from: BaseId;
  colors: Partial<Record<ColorGroup, string>>;
  hidden: readonly GroupId[];
  edits: Record<string, LayerEdit>;
  /** A multiplier of every name's size. */
  labelScale: number;
  /** 0 (few names) to 1 (many); half is as the base style has it. */
  density: number;
}

export const EMPTY_DESIGN: Design = { from: 'bright', colors: {}, hidden: [], edits: {}, labelScale: 1, density: 0.5 };

const PARK_WORDS = /park|wood|grass|pitch|cemetery|golf|forest|wetland|garden|recreation/;

/** The group a layer belongs to, from the data it draws and its name. */
export function groupOf(layer: Pick<LayerSpecification, 'id' | 'type'> & { 'source-layer'?: string }): GroupId {
  const sourceLayer = layer['source-layer'] ?? '';
  if (layer.type === 'background') return 'land';
  if (layer.type === 'raster' || layer.type === 'hillshade') return 'other';
  if (layer.type === 'symbol') {
    if (sourceLayer === 'place' || sourceLayer === 'housenumber') return 'placeLabels';
    if (sourceLayer === 'transportation_name' || sourceLayer === 'transportation') return 'roadLabels';
    if (sourceLayer === 'water_name' || sourceLayer === 'waterway') return 'waterLabels';
    return 'poi';
  }
  switch (sourceLayer) {
    case 'water':
    case 'waterway':
      return 'water';
    case 'park':
      return 'parks';
    case 'landcover':
    case 'landuse':
      return PARK_WORDS.test(layer.id) ? 'parks' : 'land';
    case 'building':
      return 'buildings';
    case 'transportation':
    case 'aeroway':
      return 'roads';
    case 'boundary':
      return 'boundaries';
    default:
      return 'other';
  }
}

type AnyLayer = LayerSpecification & { 'source-layer'?: string };

/** A readable name for a layer: "highway-name-major" is "Highway name major". */
export function layerTitle(id: string): string {
  const words = id.replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The paint property that carries a layer's main colour, and the one for its opacity. */
export function colorProperty(layer: Pick<LayerSpecification, 'type'>): string | null {
  switch (layer.type) {
    case 'background':
      return 'background-color';
    case 'fill':
      return 'fill-color';
    case 'line':
      return 'line-color';
    case 'fill-extrusion':
      return 'fill-extrusion-color';
    case 'symbol':
      return 'text-color';
    default:
      return null;
  }
}

export const opacityProperty = (layer: Pick<LayerSpecification, 'type'>): string | null =>
  layer.type === 'symbol' ? 'text-opacity' : layer.type === 'raster' ? null : `${layer.type}-opacity`;

const isLabel = (layer: AnyLayer) =>
  layer.type === 'symbol' && layer.layout !== undefined && 'text-field' in layer.layout;

/** Whether a layer can be given a width or a text size. */
export const canScale = (layer: Pick<LayerSpecification, 'type'>) => layer.type === 'line' || layer.type === 'symbol';

/**
 * A size, or a size that changes with zoom, made `factor` times as big. A zoom curve is scaled at its values, as the
 * style rules do not allow the zoom to be used inside a sum.
 */
export function scaleSize(value: unknown, factor: number): unknown {
  if (factor === 1) return value;
  if (typeof value === 'number') return Number((value * factor).toFixed(3));
  if (Array.isArray(value)) {
    const [kind, , input] = value as unknown[];
    const zoomInput = Array.isArray(input) && input[0] === 'zoom';
    if (kind === 'interpolate' && zoomInput) {
      return value.map((part, index) => (index >= 4 && index % 2 === 0 ? scaleSize(part, factor) : part));
    }
    if (kind === 'step' && Array.isArray(value[1]) && value[1][0] === 'zoom') {
      return value.map((part, index) =>
        index === 2 || (index >= 4 && index % 2 === 0) ? scaleSize(part, factor) : part,
      );
    }
    if (JSON.stringify(value).includes('"zoom"')) return value;
    return ['*', factor, value];
  }
  if (value && typeof value === 'object' && 'stops' in value && Array.isArray((value as { stops: unknown }).stops)) {
    const old = value as { stops: [number, unknown][] };
    return { ...old, stops: old.stops.map(([zoom, size]) => [zoom, scaleSize(size, factor)]) };
  }
  return value;
}

const PADDING_RANGE_PX = 24;

/** The colour a flat group colour gives a layer; casings of roads are a shade darker so the road still has an edge. */
function groupedColor(group: ColorGroup, layer: AnyLayer, color: string): string {
  if (group === 'roads' && /casing/.test(layer.id)) {
    const parsed = parseColor(color);
    return parsed ? colorText(shade(parsed, -0.28)) : color;
  }
  return color;
}

export function colorGroupOf(group: GroupId, layer: AnyLayer): ColorGroup | null {
  if (isLabel(layer)) return 'labels';
  switch (group) {
    case 'land':
    case 'water':
    case 'parks':
    case 'buildings':
    case 'roads':
    case 'boundaries':
      return group;
    default:
      return null;
  }
}

/** The colour behind a layer's text, which is what its halo should match. */
function backdropGroup(group: GroupId): ColorGroup {
  return group === 'waterLabels' ? 'water' : 'land';
}

/** The base style with the design laid over it. The base is not changed. */
export function applyDesign(base: StyleSpecification, design: Design): StyleSpecification {
  const hidden = new Set<GroupId>(design.hidden);
  const backdrop = (group: ColorGroup): string | undefined => {
    const set = design.colors[group];
    if (set) return set;
    const layer = base.layers.find((candidate) => {
      const found = candidate as AnyLayer;
      return colorGroupOf(groupOf(found), found) === group && !isLabel(found);
    });
    const property = layer ? colorProperty(layer) : null;
    const value = layer && property ? (layer.paint as Record<string, unknown> | undefined)?.[property] : undefined;
    const color = firstColor(value);
    return color ? colorText(color) : undefined;
  };

  const layers = base.layers.map((source) => {
    const layer = structuredClone(source) as AnyLayer;
    const group = groupOf(layer);
    const edit = design.edits[layer.id];
    const paint = { ...(layer.paint ?? {}) } as Record<string, unknown>;
    const layout = { ...(layer.layout ?? {}) } as Record<string, unknown>;
    const label = isLabel(layer);
    const colorGroup = colorGroupOf(group, layer);

    const flat = colorGroup ? design.colors[colorGroup] : undefined;
    const property = colorProperty(layer);
    if (flat && colorGroup && property) {
      paint[property] = groupedColor(colorGroup, layer, flat);
      if (layer.type === 'fill') delete paint['fill-outline-color'];
    }
    if (label && flat) {
      // A halo of the old colour would be a bright outline on a dark map, so it follows the colour behind the text.
      const behind = backdrop(backdropGroup(group));
      if (behind && paint['text-halo-color'] !== undefined) paint['text-halo-color'] = behind;
    }
    if (edit?.color && property) paint[property] = edit.color;
    if (edit?.halo && label) paint['text-halo-color'] = edit.halo;
    const opacity = opacityProperty(layer);
    if (edit?.opacity !== undefined && opacity) paint[opacity] = edit.opacity;

    const factor = (edit?.scale ?? 1) * (label ? design.labelScale : 1);
    if (layer.type === 'line' && edit?.scale !== undefined)
      paint['line-width'] = scaleSize(paint['line-width'] ?? 1, factor);
    if (label && factor !== 1) layout['text-size'] = scaleSize(layout['text-size'] ?? 16, factor);
    if (label && design.density !== 0.5) {
      const was = typeof layout['text-padding'] === 'number' ? layout['text-padding'] : 2;
      layout['text-padding'] = Math.max(0, Number((was + (0.5 - design.density) * PADDING_RANGE_PX).toFixed(1)));
    }

    if (hidden.has(group) || edit?.hidden) layout['visibility'] = 'none';
    layer.paint = paint as never;
    layer.layout = layout as never;
    return layer;
  });
  return { ...base, layers };
}

/** The colour a style gives a group before any design: that of its first layer that has one. */
export function groupColor(style: StyleSpecification, group: ColorGroup): Rgba | null {
  for (const layer of style.layers as AnyLayer[]) {
    if (isLabel(layer) !== (group === 'labels') || colorGroupOf(groupOf(layer), layer) !== group) continue;
    const color = colorOf(layer);
    if (color) return color;
  }
  return null;
}

/** The colour of a layer's main property in a style, if it has one that is a colour. */
export function colorOf(layer: LayerSpecification): Rgba | null {
  const property = colorProperty(layer);
  if (!property) return null;
  return firstColor((layer.paint as Record<string, unknown> | undefined)?.[property]);
}

/** Whether the design changes nothing. */
export const isUntouched = (design: Design): boolean =>
  Object.keys(design.colors).length === 0 &&
  design.hidden.length === 0 &&
  Object.keys(design.edits).length === 0 &&
  design.labelScale === 1 &&
  design.density === 0.5;
