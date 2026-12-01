// What one eclipse looks like on the map.
import type { Feature } from 'geojson';
import { gridShapes } from '../../../shared/geo/gridShapes';
import type { LatLon } from '../../../shared/geo/LatLon';
import { unwrapLine } from '../../../shared/geo/unwrapLine';
import { centralPath, coverageGrid, type Eclipse, type Grid, type PathPoint } from './eclipse';
import { type LunarEclipse, visibilityGrid } from './lunarEclipse';

/** The shares of the sun's disc covered at which a zone of a solar eclipse is drawn. */
export const SOLAR_ZONES = [0.001, 0.2, 0.4, 0.6, 0.8];
/** For a lunar eclipse: where the moon is up for some of it, and for all of it. */
export const LUNAR_ZONES = [0.001, 0.999];

const shapesOf = ({ columns, rows, step, values }: Grid, thresholds: readonly number[], kind: string): Feature[] =>
  gridShapes({ columns, rows, values, firstLat: 90, latStep: -step, lonStep: step }, thresholds).map((geometry) => ({
    type: 'Feature',
    properties: { kind },
    geometry,
  }));

const position = ({ lat, lon }: LatLon): [number, number] => [lon, lat];

/** Beyond this spread of longitude, a piece of the band is going round a pole and cannot be drawn flat. */
const POLAR_SPREAD = 90;

/**
 * The band of totality or annularity, one piece between each pair of moments, and its centre line. One outline for the
 * whole band would fold over itself where the path passes near a pole; pieces do not.
 */
export function pathShapes(path: readonly PathPoint[]): Feature[] {
  if (path.length < 2) return [];
  const pieces = path.slice(1).flatMap((point, i) => {
    const before = path[i] as PathPoint;
    const ring = unwrapLine([before.north, point.north, point.south, before.south, before.north].map(position));
    const lons = ring.map(([lon]) => lon);
    return Math.max(...lons) - Math.min(...lons) > POLAR_SPREAD ? [] : [[ring]];
  });
  return [
    { type: 'Feature', properties: { kind: 'band' }, geometry: { type: 'MultiPolygon', coordinates: pieces } },
    {
      type: 'Feature',
      properties: { kind: 'centre' },
      geometry: { type: 'LineString', coordinates: unwrapLine(path.map((point) => position(point.centre))) },
    },
  ];
}

export function solarShapes(eclipse: Eclipse): Feature[] {
  const greatest: Feature[] = eclipse.greatest
    ? [
        {
          type: 'Feature',
          properties: { kind: 'greatest' },
          geometry: { type: 'Point', coordinates: position(eclipse.greatest) },
        },
      ]
    : [];
  return [
    ...shapesOf(coverageGrid(eclipse), SOLAR_ZONES, 'zone'),
    ...(eclipse.kind === 'partial' ? [] : pathShapes(centralPath(eclipse))),
    ...greatest,
  ];
}

export const lunarShapes = (eclipse: LunarEclipse): Feature[] => shapesOf(visibilityGrid(eclipse), LUNAR_ZONES, 'moon');
