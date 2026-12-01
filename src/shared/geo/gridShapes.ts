// Areas of a map where values sampled on a grid reach a threshold, traced as shapes.
import { contours } from 'd3-contour';
import type { MultiPolygon } from 'geojson';

export interface SampleGrid {
  columns: number;
  rows: number;
  /** Row by row; column 0 is at 180° west. */
  values: readonly number[];
  /** The latitude of row 0, and the degrees from one row to the next (negative if rows go south). */
  firstLat: number;
  latStep: number;
  lonStep: number;
}

/** Flat maps cannot draw closer to the poles than about this. */
const LAT_LIMIT = 85;
const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

/** One shape per threshold, covering everywhere the value is at least that much. */
export function gridShapes(grid: SampleGrid, thresholds: readonly number[]): MultiPolygon[] {
  const { columns, rows, values, firstLat, latStep, lonStep } = grid;
  const trace = contours().size([columns, rows]);
  return thresholds.map((threshold) => ({
    type: 'MultiPolygon',
    // A contour's coordinates count grid cells, with each sample in the middle of its cell.
    coordinates: trace
      .contour(values as number[], threshold)
      .coordinates.map((polygon) =>
        polygon.map((ring) =>
          ring.map(([x = 0, y = 0]) => [
            clamp((x - 0.5) * lonStep - 180, 180),
            clamp(firstLat + (y - 0.5) * latStep, LAT_LIMIT),
          ]),
        ),
      ),
  }));
}
