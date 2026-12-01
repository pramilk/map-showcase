import { contours } from 'd3-contour';
import type { MultiPolygon } from 'geojson';
import type { TimeGrid } from './TimeGrid';

/** Cells not reached count as this many times the limit, far outside the outline. */
const UNREACHED = 10;

export interface Area {
  shape: MultiPolygon;
  squareMetres: number;
}

/** The outline of the cells reached within the limit, traced by marching squares, and the ground it covers. */
export function outlineArea(grid: TimeGrid, maxSeconds: number, cellMetres: number): Area {
  const { seconds, width, height, west, north, cellLon, cellLat } = grid;
  // d3-contour traces "value >= threshold", so negate: inside means time <= limit.
  const values = Array.from(seconds, (value) => -Math.min(value, maxSeconds * UNREACHED));
  const [traced] = contours().size([width, height]).smooth(true).thresholds([-maxSeconds])(values);
  const reached = seconds.reduce((count, value) => (value <= maxSeconds ? count + 1 : count), 0);
  return {
    shape: {
      type: 'MultiPolygon',
      coordinates: (traced?.coordinates ?? []).map((polygon) =>
        polygon.map((ring) => ring.map(([x = 0, y = 0]) => [west + x * cellLon, north - y * cellLat])),
      ),
    },
    squareMetres: reached * cellMetres * cellMetres,
  };
}
