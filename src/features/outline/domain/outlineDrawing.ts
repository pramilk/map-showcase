// Paths for drawing the places of the outline game: one alone, big, and all of them small with one marked.
import { geoAlbersUsa, geoAzimuthalEqualArea, geoCentroid, geoNaturalEarth1, geoPath } from 'd3-geo';
import { geometryOf, type OutlineSet, type Place } from './outlineGame';

/**
 * A place alone, as large as the box lets it be. It is drawn on a map centred on the place itself, so that a country
 * that crosses the date line, or lies near a pole, is drawn as it is and not torn or stretched.
 */
export function outlinePath(place: Pick<Place, 'polygons'>, size: number, padding = 14): string {
  const shape = geometryOf(place.polygons);
  const [lon, lat] = geoCentroid(shape);
  const projection = geoAzimuthalEqualArea()
    .rotate([-lon, -lat])
    .fitExtent(
      [
        [padding, padding],
        [size - padding, size - padding],
      ],
      shape,
    );
  return geoPath(projection)(shape) ?? '';
}

export interface Locator {
  width: number;
  height: number;
  /** Every place, small. */
  all: { id: string; d: string }[];
  /** The one to point out. */
  marked: string;
}

/** Every place of a set on one small map, with one of them marked: the world, or the United States with its insets. */
export function locatorOf(set: OutlineSet, places: readonly Place[], markedId: string, width: number): Locator {
  const shapes = places.map((place) => ({ id: place.id, shape: geometryOf(place.polygons) }));
  const everything = { type: 'GeometryCollection' as const, geometries: shapes.map(({ shape }) => shape) };
  const projection = set === 'states' ? geoAlbersUsa() : geoNaturalEarth1();
  projection.fitWidth(width - 4, set === 'states' ? everything : { type: 'Sphere' });
  const path = geoPath(projection);
  const [[, top], [, bottom]] = path.bounds(set === 'states' ? everything : { type: 'Sphere' });
  const drawn = shapes.map(({ id, shape }) => ({ id, d: path(shape) ?? '' }));
  return {
    width,
    height: Math.ceil(bottom - top) + 4,
    all: drawn,
    marked: drawn.find((entry) => entry.id === markedId)?.d ?? '',
  };
}
