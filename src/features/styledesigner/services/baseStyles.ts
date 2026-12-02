// The styles a design starts from, fetched once each from OpenFreeMap, which serves them to the map itself.
import type { StyleSpecification } from 'maplibre-gl';
import type { BaseId } from '../domain/styleModel';

const OPENFREEMAP = 'https://tiles.openfreemap.org/styles';
const cache = new Map<BaseId, Promise<StyleSpecification>>();

export type StyleLoader = (id: BaseId) => Promise<StyleSpecification>;

/** A style is a list of layers over the map's tile data; it is the same data in each, drawn differently. */
export const loadBaseStyle: StyleLoader = (id) => {
  let loading = cache.get(id);
  if (!loading) {
    loading = fetch(`${OPENFREEMAP}/${id}`).then((response) => {
      if (!response.ok) throw new Error(`The ${id} style could not be loaded.`);
      return response.json() as Promise<StyleSpecification>;
    });
    // A failed load is tried again next time.
    loading.catch(() => cache.delete(id));
    cache.set(id, loading);
  }
  return loading;
};

/** Reads a style file the visitor chose; anything that is not a map style is refused with a reason. */
export async function readStyleFile(file: File): Promise<StyleSpecification> {
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('That file is not JSON.');
  }
  const style = data as Partial<StyleSpecification> | null;
  if (style?.version !== 8 || !Array.isArray(style.layers) || typeof style.sources !== 'object') {
    throw new Error('That is not a MapLibre style (it needs "version": 8, "sources" and "layers").');
  }
  return style as StyleSpecification;
}
