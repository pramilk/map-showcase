// Whether the names on a style can be read: the contrast of each label's text with what is behind it.
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { contrastRatio, firstColor, over, type Rgba } from './colors';
import { colorOf, groupOf, layerTitle } from './styleModel';

/** WCAG AA for text of ordinary size. */
export const AA = 4.5;
const FALLBACK: Rgba = { r: 255, g: 255, b: 255, a: 1 };

export interface LabelContrast {
  layerId: string;
  title: string;
  ratio: number;
  passes: boolean;
  text: Rgba;
  backdrop: Rgba;
}

type AnyLayer = LayerSpecification & { 'source-layer'?: string };

/** The colour of the first visible layer of a group, laid over the land. */
function groupColor(layers: readonly AnyLayer[], pick: (layer: AnyLayer) => boolean): Rgba | null {
  const layer = layers.find((candidate) => candidate.layout?.visibility !== 'none' && pick(candidate));
  return layer ? colorOf(layer) : null;
}

/** Every visible name on a style, with its contrast, the worst first. */
export function labelContrast(style: StyleSpecification): LabelContrast[] {
  const layers = style.layers as AnyLayer[];
  const land = groupColor(layers, (layer) => layer.type === 'background') ?? FALLBACK;
  const water = groupColor(layers, (layer) => layer.type === 'fill' && groupOf(layer) === 'water');
  const found: LabelContrast[] = [];
  for (const layer of layers) {
    if (
      layer.type !== 'symbol' ||
      layer.layout?.visibility === 'none' ||
      !layer.layout ||
      !('text-field' in layer.layout)
    )
      continue;
    const paint = (layer.paint ?? {}) as Record<string, unknown>;
    const text = firstColor(paint['text-color']);
    if (!text) continue;
    const haloWidth = paint['text-halo-width'];
    const haloColor = firstColor(paint['text-halo-color']);
    const hasHalo = haloColor !== null && haloColor.a > 0.5 && (typeof haloWidth !== 'number' || haloWidth >= 1);
    const ground = groupOf(layer) === 'waterLabels' ? (water ?? land) : land;
    const backdrop = hasHalo ? over(haloColor, ground) : ground;
    const ratio = contrastRatio(over(text, backdrop), backdrop);
    found.push({ layerId: layer.id, title: layerTitle(layer.id), ratio, passes: ratio >= AA, text, backdrop });
  }
  return found.sort((a, b) => a.ratio - b.ratio);
}
