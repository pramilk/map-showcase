import type { Feature } from 'geojson';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import { tagId } from '../../../shared/map/nameTag';
import type { CountryShape } from '../../../shared/world/worldCountries110m';
import { COLORS, homeOf, movedGeometry, type Placed, shapeGeometry } from '../domain/countrySize';

/** The layer whose countries are dragged; `index` is their place in the list. */
export const SIZE_LAYER_ID = 'size-moved';

/** Each placed country where it has been put, named, with a dashed outline left at home. */
export function sizeOverlay(placed: readonly Placed[], shapes: ReadonlyMap<string, CountryShape>): MapOverlay {
  const features: Feature[] = placed.flatMap(({ id, centre }, index) => {
    const shape = shapes.get(id);
    if (!shape) return [];
    const color = COLORS[index % COLORS.length] ?? '#0072b2';
    const middle = centre ?? homeOf(shape);
    const moved: Feature = {
      type: 'Feature',
      // The anchor follows the pointer, so the country keeps its grip while it is dragged.
      properties: { kind: 'moved', index, color, anchorLon: middle[0], anchorLat: middle[1] },
      geometry: centre ? movedGeometry(shape, centre) : shapeGeometry(shape),
    };
    const home: Feature[] = centre
      ? [{ type: 'Feature', properties: { kind: 'home', color }, geometry: shapeGeometry(shape) }]
      : [];
    // Its name, in the middle of it, wherever it is put.
    const name: Feature = {
      type: 'Feature',
      properties: { kind: 'name', tag: tagId(shape.name, color) },
      geometry: { type: 'Point', coordinates: [middle[0], middle[1]] },
    };
    return [...home, moved, name];
  });
  return {
    id: 'size',
    data: { type: 'FeatureCollection', features },
    layers: [
      {
        id: 'size-home',
        type: 'line',
        filter: ['==', ['get', 'kind'], 'home'],
        paint: { 'line-color': ['get', 'color'], 'line-width': 1.5, 'line-dasharray': [3, 2] },
      },
      {
        id: SIZE_LAYER_ID,
        type: 'fill',
        filter: ['==', ['get', 'kind'], 'moved'],
        paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.55 },
      },
      {
        id: 'size-edge',
        type: 'line',
        filter: ['==', ['get', 'kind'], 'moved'],
        paint: { 'line-color': ['get', 'color'], 'line-width': 2 },
      },
      {
        id: 'size-name',
        type: 'symbol',
        filter: ['==', ['get', 'kind'], 'name'],
        // Always shown, even where two countries overlap: a hidden name would leave a shape nobody can tell.
        layout: { 'icon-image': ['get', 'tag'], 'icon-allow-overlap': true, 'icon-ignore-placement': true },
      },
    ],
  };
}
