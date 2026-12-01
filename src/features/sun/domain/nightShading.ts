// Where it is dark at one moment, as shapes for a flat map.
import type { Feature } from 'geojson';
import { subsolarPoint } from '../../../shared/astro/solar';
import { gridShapes } from '../../../shared/geo/gridShapes';

/** Sunset (allowing for refraction), then the ends of civil, nautical and astronomical twilight, as sun depths. */
export const NIGHT_DEPTHS = [0.833, 6, 12, 18];

/** The grid the sun's height is sampled on, in degrees. */
const STEP = 2;
const LAT_LIMIT = 86;
const COLUMNS = 360 / STEP + 1;
const ROWS = (2 * LAT_LIMIT) / STEP + 1;
const RAD = Math.PI / 180;

/**
 * One shape per depth, covering everywhere the sun is at least that far below the horizon. Drawn translucent one over
 * another, they darken step by step into night. The sun's height is worked out on a grid and traced as contours, which
 * copes with polar day and night, where the edge of night is not a simple line.
 */
export function nightShading(ms: number): Feature[] {
  const sun = subsolarPoint(ms);
  const [sinD, cosD] = [Math.sin(sun.lat * RAD), Math.cos(sun.lat * RAD)];
  const values = new Array<number>(COLUMNS * ROWS);
  for (let row = 0; row < ROWS; row++) {
    const lat = (row * STEP - LAT_LIMIT) * RAD;
    const [a, b] = [Math.sin(lat) * sinD, Math.cos(lat) * cosD];
    for (let column = 0; column < COLUMNS; column++) {
      const hour = (column * STEP - 180 - sun.lon) * RAD;
      values[row * COLUMNS + column] = -Math.asin(Math.min(1, Math.max(-1, a + b * Math.cos(hour)))) / RAD;
    }
  }
  const grid = { columns: COLUMNS, rows: ROWS, values, firstLat: -LAT_LIMIT, latStep: STEP, lonStep: STEP };
  return gridShapes(grid, NIGHT_DEPTHS).map((geometry, i) => ({
    type: 'Feature',
    properties: { depth: NIGHT_DEPTHS[i] },
    geometry,
  }));
}
