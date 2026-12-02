import { describe, expect, it } from 'vitest';
import { cutEdges, edgeCurves, gridFor, PIECE_COUNTS, piecePath, reversed, seeded, TAB_REACH } from './cutting';

/** The points along a piece's path, with each curve followed in 24 steps. */
function outline(path: string): [number, number][] {
  const numbers = (path.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const points: [number, number][] = [];
  let [x, y] = [numbers[0] ?? 0, numbers[1] ?? 0];
  points.push([x, y]);
  for (let i = 2; i + 5 < numbers.length + 0; i += 6) {
    const [c1x, c1y, c2x, c2y, ex, ey] = numbers.slice(i, i + 6) as [number, number, number, number, number, number];
    for (let step = 1; step <= 24; step++) {
      const t = step / 24;
      const m = 1 - t;
      points.push([
        m * m * m * x + 3 * m * m * t * c1x + 3 * m * t * t * c2x + t * t * t * ex,
        m * m * m * y + 3 * m * m * t * c1y + 3 * m * t * t * c2y + t * t * t * ey,
      ]);
    }
    [x, y] = [ex, ey];
  }
  return points;
}

/** The area inside a closed outline, by the shoelace formula (positive when it is walked clockwise on a screen). */
const area = (points: readonly [number, number][]) => {
  let sum = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length] as [number, number];
    sum += x * ny - nx * y;
  });
  return sum / 2;
};

describe('gridFor', () => {
  it('makes a count near the one asked for, with cells that are nearly square, for every size and shape of picture', () => {
    for (const requested of PIECE_COUNTS) {
      for (const aspect of [1.5, 1, 0.75, 2]) {
        const { columns, rows, pieces } = gridFor(requested, aspect);
        expect(pieces).toBe(columns * rows);
        // The smallest puzzle has few choices of rows and columns, so it may be further off.
        expect(Math.abs(pieces - requested) / requested, `${requested} at ${aspect}`).toBeLessThan(
          requested <= 24 ? 0.35 : 0.2,
        );
        const cell = aspect / (columns / rows);
        expect(cell).toBeGreaterThan(0.75);
        expect(cell).toBeLessThan(1.34);
      }
    }
  });

  it('gives 28 by 18 or near it for about 500 pieces of a picture three halves as wide as tall', () => {
    const { columns, rows } = gridFor(500, 1.5);
    expect(columns / rows).toBeCloseTo(1.5, 0);
    expect(columns * rows).toBeGreaterThan(450);
  });
});

describe('cutEdges', () => {
  const grid = { columns: 6, rows: 4, pieces: 24 };

  it('leaves the border of the picture flat and gives every other edge a tab', () => {
    const edges = cutEdges(grid, seeded(1));
    expect(edges.horizontal[0]?.every((edge) => edge === null)).toBe(true);
    expect(edges.horizontal[4]?.every((edge) => edge === null)).toBe(true);
    expect(edges.vertical.every((row) => row[0] === null && row[6] === null)).toBe(true);
    expect(edges.horizontal.slice(1, 4).every((row) => row.every((edge) => edge !== null))).toBe(true);
    expect(edges.vertical.every((row) => row.slice(1, 6).every((edge) => edge !== null))).toBe(true);
  });

  it('is the same cut from the same seed', () => {
    expect(cutEdges(grid, seeded(9))).toEqual(cutEdges(grid, seeded(9)));
    expect(cutEdges(grid, seeded(9))).not.toEqual(cutEdges(grid, seeded(10)));
  });

  it('points tabs both ways, so that the pieces are not all alike', () => {
    const signs = new Set(
      cutEdges(grid, seeded(2))
        .horizontal.flat()
        .map((edge) => edge?.sign),
    );
    expect(signs.has(1)).toBe(true);
    expect(signs.has(-1)).toBe(true);
  });
});

describe('edgeCurves', () => {
  it('is a straight line with no tab, and joins end to end with one', () => {
    expect(edgeCurves(0, 0, 90, 0, { x: 0, y: 1 }, null)).toHaveLength(1);
    const curves = edgeCurves(0, 0, 90, 0, { x: 0, y: 1 }, { sign: 1, shift: 0, size: 1 });
    expect(curves[0]?.slice(0, 2)).toEqual([0, 0]);
    expect(curves.at(-1)?.slice(6)).toEqual([90, 0]);
    curves.slice(1).forEach((curve, i) => {
      const before = curves[i] as readonly number[];
      expect(curve[0]).toBeCloseTo(before[6] as number, 6);
      expect(curve[1]).toBeCloseTo(before[7] as number, 6);
    });
  });

  it('reaches out to the side the tab points, and the other way for the other sign', () => {
    const reach = (sign: 1 | -1) => {
      const ys = edgeCurves(0, 0, 100, 0, { x: 0, y: 1 }, { sign, shift: 0, size: 1 }).flatMap((c) => [
        c[1],
        c[3],
        c[5],
        c[7],
      ]);
      return sign === 1 ? Math.max(...ys) : Math.min(...ys);
    };
    expect(reach(1)).toBeGreaterThan(20);
    expect(reach(-1)).toBeLessThan(-20);
  });

  it('walked backwards is the same edge', () => {
    const curves = edgeCurves(0, 0, 100, 0, { x: 0, y: 1 }, { sign: 1, shift: 0.03, size: 1.05 });
    const back = reversed(curves);
    expect(back[0]?.slice(0, 2)).toEqual([100, 0]);
    expect(reversed(back)).toEqual(curves);
  });
});

describe('piecePath', () => {
  const grid = { columns: 5, rows: 4, pieces: 20 };
  const [w, h] = [60, 50];
  const edges = cutEdges(grid, seeded(5));

  it('cuts pieces that fit exactly: their areas add up to the picture, with no gap and no overlap', () => {
    let total = 0;
    for (let row = 0; row < grid.rows; row++) {
      for (let column = 0; column < grid.columns; column++) total += area(outline(piecePath(column, row, w, h, edges)));
    }
    expect(total).toBeCloseTo(grid.columns * w * grid.rows * h, 0);
  });

  it('keeps every piece within its cell and the reach of its tabs', () => {
    const reach = TAB_REACH * Math.max(w, h);
    for (let row = 0; row < grid.rows; row++) {
      for (let column = 0; column < grid.columns; column++) {
        for (const [x, y] of outline(piecePath(column, row, w, h, edges))) {
          expect(x).toBeGreaterThanOrEqual(column * w - reach);
          expect(x).toBeLessThanOrEqual((column + 1) * w + reach);
          expect(y).toBeGreaterThanOrEqual(row * h - reach);
          expect(y).toBeLessThanOrEqual((row + 1) * h + reach);
        }
      }
    }
  });

  it('is a plain rectangle for a corner piece of a picture with no inner edges', () => {
    const flat = cutEdges({ columns: 1, rows: 1, pieces: 1 }, seeded(1));
    expect(Math.abs(area(outline(piecePath(0, 0, 60, 50, flat))))).toBeCloseTo(3000, 0);
  });

  it('can be drawn at the origin of its own canvas', () => {
    const moved = piecePath(2, 1, w, h, edges, { x: 2 * w - 10, y: h - 10 });
    expect(moved.startsWith('M10 10')).toBe(true);
  });
});
