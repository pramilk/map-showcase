// The page address: from=<base>, d=<the design>, and the map view. The design is small JSON, written in base64url.
import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import {
  COLOR_GROUPS,
  type ColorGroup,
  type Design,
  EMPTY_DESIGN,
  type GroupId,
  HIDEABLE,
  isBase,
  type LayerEdit,
} from './styleModel';

export interface DesignerViewState extends MapViewState {
  design: Design;
}

export const EMPTY_DESIGNER: DesignerViewState = { basemap: 'bright', camera: null, design: EMPTY_DESIGN };

const toBase64Url = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (text: string) => {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
};

const COLOR = /^#[0-9a-f]{6}$/i;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const number = (value: unknown, low: number, high: number) =>
  typeof value === 'number' && value >= low && value <= high ? value : undefined;

function cleanEdit(value: unknown): LayerEdit | null {
  if (!isRecord(value)) return null;
  const edit: LayerEdit = {};
  if (typeof value['c'] === 'string' && COLOR.test(value['c'])) edit.color = value['c'];
  if (typeof value['h'] === 'string' && COLOR.test(value['h'])) edit.halo = value['h'];
  const opacity = number(value['o'], 0, 1);
  if (opacity !== undefined) edit.opacity = opacity;
  const scale = number(value['s'], 0.2, 5);
  if (scale !== undefined) edit.scale = scale;
  if (value['x'] === 1) edit.hidden = true;
  return Object.keys(edit).length > 0 ? edit : null;
}

/** The design in a fragment's `d=`; anything that is not understood is left out rather than trusted. */
export function readDesign(from: string | null, packed: string | null): Design {
  const design: Design = { ...EMPTY_DESIGN, from: isBase(from) ? from : 'bright' };
  if (!packed) return design;
  let data: unknown;
  try {
    data = JSON.parse(fromBase64Url(packed));
  } catch {
    return design;
  }
  if (!isRecord(data)) return design;
  const colors: Partial<Record<ColorGroup, string>> = {};
  if (isRecord(data['g'])) {
    for (const group of COLOR_GROUPS) {
      const value = data['g'][group];
      if (typeof value === 'string' && COLOR.test(value)) colors[group] = value;
    }
  }
  const hidden = Array.isArray(data['x'])
    ? data['x'].filter((group): group is GroupId => HIDEABLE.includes(group))
    : [];
  const edits: Record<string, LayerEdit> = {};
  if (isRecord(data['e'])) {
    for (const [id, raw] of Object.entries(data['e'])) {
      const edit = cleanEdit(raw);
      if (edit) edits[id] = edit;
    }
  }
  return {
    ...design,
    colors,
    hidden,
    edits,
    labelScale: number(data['l'], 0.5, 2) ?? 1,
    density: number(data['n'], 0, 1) ?? 0.5,
  };
}

export function decodeDesignerView(fragment: string): DesignerViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  return { ...decodeMapView(params), design: readDesign(params.get('from'), params.get('d')) };
}

export function encodeDesignerView({ basemap, camera, design }: DesignerViewState): string {
  const data: Record<string, unknown> = {};
  if (Object.keys(design.colors).length > 0) data['g'] = design.colors;
  if (design.hidden.length > 0) data['x'] = design.hidden;
  const edits: Record<string, unknown> = {};
  for (const [id, edit] of Object.entries(design.edits)) {
    edits[id] = {
      ...(edit.color && { c: edit.color }),
      ...(edit.halo && { h: edit.halo }),
      ...(edit.opacity !== undefined && { o: edit.opacity }),
      ...(edit.scale !== undefined && { s: edit.scale }),
      ...(edit.hidden && { x: 1 }),
    };
  }
  if (Object.keys(edits).length > 0) data['e'] = edits;
  if (design.labelScale !== 1) data['l'] = design.labelScale;
  if (design.density !== 0.5) data['n'] = design.density;
  const parts: string[] = [];
  if (design.from !== 'bright') parts.push(`from=${design.from}`);
  if (Object.keys(data).length > 0) parts.push(`d=${toBase64Url(JSON.stringify(data))}`);
  parts.push(...encodeMapView({ basemap, camera }));
  return parts.join('&');
}
