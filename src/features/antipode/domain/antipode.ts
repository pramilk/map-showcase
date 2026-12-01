// The point diametrically opposite another, and what is there.
import { geoContains } from 'd3-geo';
import type { MultiPolygon } from 'geojson';
import { wrapLongitude } from '../../../shared/geo/angles';
import { sphericalDistance } from '../../../shared/geo/geodesy';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { CountryShape } from '../../../shared/world/worldCountries110m';

export const antipodeOf = ({ lat, lon }: LatLon): LatLon => ({
  lat: lat === 0 ? 0 : -lat,
  lon: wrapLongitude(lon + 180),
});

/** Straight through the middle: the mean diameter, in metres. */
export const THROUGH_EARTH_M = 12_742_018;
/** Over the surface to the antipode: half a great circle, in metres. */
export const OVER_SURFACE_M = 20_015_115;

/** A country's rings as GeoJSON polygons. Each ring is stored flat: lon, lat, lon, lat, … */
export const countryGeometry = ({ polygons }: CountryShape): MultiPolygon => ({
  type: 'MultiPolygon',
  coordinates: polygons.map((polygon) =>
    polygon.map((ring) => {
      const pairs: [number, number][] = [];
      for (let i = 0; i + 1 < ring.length; i += 2) pairs.push([ring[i] ?? 0, ring[i + 1] ?? 0]);
      return pairs;
    }),
  ),
});

export const countryAt = ({ lat, lon }: LatLon, shapes: readonly CountryShape[]): string | null =>
  shapes.find((shape) => geoContains(countryGeometry(shape), [lon, lat]))?.name ?? null;

export interface NearestLand extends LatLon {
  country: string;
  metres: number;
}

/** The closest point of any country outline, to the outlines' coarse 1:110 million accuracy. */
export function nearestLand(point: LatLon, shapes: readonly CountryShape[]): NearestLand | null {
  let best: NearestLand | null = null;
  for (const shape of shapes) {
    for (const polygon of shape.polygons) {
      const ring = polygon[0] ?? [];
      for (let i = 0; i + 1 < ring.length; i += 2) {
        const vertex = { lon: ring[i] ?? 0, lat: ring[i + 1] ?? 0 };
        const metres = sphericalDistance(point, vertex);
        if (!best || metres < best.metres) best = { ...vertex, metres, country: shape.name };
      }
    }
  }
  return best;
}

/**
 * Which ocean a point at sea is in, from rough meridian and parallel boundaries. They only have to run between the
 * oceans, as this is asked only of points that are not on land.
 */
export function oceanAt({ lat, lon }: LatLon): string {
  if (lat >= 66.5) return 'Arctic Ocean';
  if (lat <= -60) return 'Southern Ocean';
  const atlanticWest = lat > 18 ? -100 : lat > 8 ? -85 : -70;
  if (lon > atlanticWest && lon <= 20) return 'Atlantic Ocean';
  if (lat > 30) return lon > 20 && lon <= 45 ? 'Atlantic Ocean' : 'Pacific Ocean';
  const indianEast = lat > -10 ? 100 : lat > -45 ? 142 : 147;
  if (lon > 20 && lon <= indianEast) return 'Indian Ocean';
  return 'Pacific Ocean';
}

export type Side =
  | { country: string; ocean: null; land: null }
  | { country: null; ocean: string; land: NearestLand | null };

export function describeSide(point: LatLon, shapes: readonly CountryShape[]): Side {
  const country = countryAt(point, shapes);
  return country
    ? { country, ocean: null, land: null }
    : { country: null, ocean: oceanAt(point), land: nearestLand(point, shapes) };
}
