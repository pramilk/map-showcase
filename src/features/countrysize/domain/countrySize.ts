// Moving countries about the globe and comparing how big they really are.
import { geoArea, geoCentroid, geoRotation } from 'd3-geo';
import type { MultiPolygon, Position } from 'geojson';
import { unwrapLine } from '../../../shared/geo/unwrapLine';
import type { CountryShape } from '../../../shared/world/worldCountries110m';

const EARTH_KM = 6371.0088;
/** Mercator cannot draw the poles, and a country carried near one would grow without end. */
export const MAX_CENTRE_LAT = 75;

/** A country's outlines as the library for spherical geometry reads them. */
export const shapeGeometry = ({ polygons }: CountryShape): MultiPolygon => ({
  type: 'MultiPolygon',
  coordinates: polygons.map((polygon) =>
    polygon.map((ring) => {
      const pairs: Position[] = [];
      for (let i = 0; i + 1 < ring.length; i += 2) pairs.push([ring[i] ?? 0, ring[i + 1] ?? 0]);
      return pairs;
    }),
  ),
});

export const homeOf = (shape: CountryShape): [number, number] => {
  const [lon, lat] = geoCentroid(shapeGeometry(shape));
  return [lon, lat];
};

/** True area in square kilometres, on a sphere. */
export const trueAreaKm2 = (shape: CountryShape): number => geoArea(shapeGeometry(shape)) * EARTH_KM * EARTH_KM;

/**
 * The country carried over the globe so that its middle lands on `to`, ready to draw on a flat map. Rotating on the
 * sphere keeps its true size and shape; the flat map then stretches it as it does everything at that latitude.
 */
export function movedGeometry(shape: CountryShape, to: [number, number]): MultiPolygon {
  const from = homeOf(shape);
  const toOrigin = geoRotation([-from[0], -from[1]]);
  const fromOrigin = geoRotation([-to[0], -to[1]]);
  const move = ([lon = 0, lat = 0]: Position): [number, number] => fromOrigin.invert(toOrigin([lon, lat]));
  return {
    type: 'MultiPolygon',
    coordinates: shapeGeometry(shape).coordinates.map((polygon) => polygon.map((ring) => unwrapLine(ring.map(move)))),
  };
}

/** How many times larger an area looks at this latitude on a Mercator map than it would at the equator. */
export const mercatorStretch = (lat: number): number =>
  1 / Math.cos((Math.min(Math.abs(lat), MAX_CENTRE_LAT) * Math.PI) / 180) ** 2;

export function compareAreas(a: { name: string; km2: number }, b: { name: string; km2: number }): string {
  const ratio = a.km2 / b.km2;
  const times = (value: number) => value.toFixed(value >= 10 ? 0 : 1);
  if (ratio >= 1.05) return `${a.name} is ${times(ratio)} times the size of ${b.name}.`;
  if (ratio <= 0.95) return `${a.name} is ${times(1 / ratio)} times smaller than ${b.name}.`;
  return `${a.name} and ${b.name} are about the same size.`;
}

/** Distinct, colour-blind-safe hues (Okabe and Ito) for the countries on the map. */
export const COLORS = ['#e69f00', '#0072b2', '#009e73', '#cc79a7', '#d55e00', '#56b4e9', '#b8a800', '#9467bd'];

export interface Placed {
  /** The outline's id, an ISO 3166-1 number. */
  id: string;
  /** Where its middle has been put, [lon, lat]; null at home. */
  centre: [number, number] | null;
}

export const PRESETS: readonly { label: string; items: Placed[] }[] = [
  {
    label: 'Greenland and DR Congo',
    items: [
      { id: '180', centre: null },
      { id: '304', centre: [-4, 2] },
    ],
  },
  { label: 'Russia at the equator', items: [{ id: '643', centre: [20, 2] }] },
  { label: 'Australia over Europe', items: [{ id: '036', centre: [15, 52] }] },
  {
    label: 'United States and China',
    items: [
      { id: '840', centre: null },
      { id: '156', centre: [-100, 10] },
    ],
  },
];
