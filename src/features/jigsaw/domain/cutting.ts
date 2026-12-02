// Cutting a picture into jigsaw pieces: how many rows and columns, and the outline of each piece, whose tabs fit the
// blanks of its neighbours exactly. No drawing and no browser here.

export interface Grid {
  columns: number;
  rows: number;
  /** The number of pieces: columns times rows, which is near the number asked for. */
  pieces: number;
}

/** The pieces that can be asked for; the large ones are for those who want an evening of it. */
export const PIECE_COUNTS = [24, 60, 120, 250, 500] as const;

/**
 * The columns and rows that make cells as square as the picture allows and a count nearest the one asked for, so that
 * a puzzle of "about 500" is 28 by 18 for a picture a third wider than tall, and no piece is a sliver.
 */
export function gridFor(requested: number, aspect: number): Grid {
  let best: Grid | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let rows = 2; rows <= 40; rows++) {
    const columns = Math.max(2, Math.round(rows * aspect));
    const pieces = columns * rows;
    // How far from the count asked for, and how far from square cells (a cell is `aspect / (columns/rows)` as wide as tall).
    const cell = aspect / (columns / rows);
    const score = Math.abs(pieces - requested) / requested + Math.abs(Math.log(cell)) * 2;
    if (score < bestScore) {
      bestScore = score;
      best = { columns, rows, pieces };
    }
  }
  return best as Grid;
}

/** A small, repeatable stream of numbers from 0 to 1, so that a puzzle can be cut the same way again. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The shape of the tab on one edge that two pieces share. */
export interface EdgeSpec {
  /** Which of the two pieces the tab belongs to: +1 for the one at the greater row or column, -1 for the other. */
  sign: 1 | -1;
  /** How far from the middle of the edge the tab sits, as a share of the edge. */
  shift: number;
  /** How big the tab is, around 1. */
  size: number;
}

export interface Edges {
  /** `horizontal[row][column]`: the edge above the piece at that row; the first row's edges are the picture's border. */
  horizontal: (EdgeSpec | null)[][];
  /** `vertical[row][column]`: the edge to the left of the piece at that column. */
  vertical: (EdgeSpec | null)[][];
}

/** Every inner edge of the picture with a tab of its own, pointing one way or the other; the border is flat. */
export function cutEdges(grid: Grid, random: () => number): Edges {
  const spec = (): EdgeSpec => ({
    sign: random() < 0.5 ? 1 : -1,
    shift: (random() - 0.5) * 0.12,
    size: 0.92 + random() * 0.16,
  });
  const horizontal = Array.from({ length: grid.rows + 1 }, (_, row) =>
    Array.from({ length: grid.columns }, () => (row === 0 || row === grid.rows ? null : spec())),
  );
  const vertical = Array.from({ length: grid.rows }, () =>
    Array.from({ length: grid.columns + 1 }, (_, column) => (column === 0 || column === grid.columns ? null : spec())),
  );
  return { horizontal, vertical };
}

/** A cubic curve: start, two control points, end. */
export type Curve = readonly [number, number, number, number, number, number, number, number];

const line = (ax: number, ay: number, bx: number, by: number): Curve => [
  ax,
  ay,
  ax + (bx - ax) / 3,
  ay + (by - ay) / 3,
  ax + ((bx - ax) * 2) / 3,
  ay + ((by - ay) * 2) / 3,
  bx,
  by,
];

/** A circular arc, as the cubic curves that follow it (each of at most a quarter turn). */
function arcCurves(
  at: (u: number, v: number) => [number, number],
  cx: number,
  cy: number,
  radius: number,
  from: number,
  to: number,
): Curve[] {
  const parts = Math.max(1, Math.ceil(Math.abs(to - from) / (Math.PI / 2)));
  const step = (to - from) / parts;
  const k = (4 / 3) * Math.tan(step / 4);
  const curves: Curve[] = [];
  for (let i = 0; i < parts; i++) {
    const a0 = from + i * step;
    const a1 = a0 + step;
    const [p0x, p0y] = at(cx + radius * Math.cos(a0), cy + radius * Math.sin(a0));
    const [c1x, c1y] = at(
      cx + radius * (Math.cos(a0) - k * Math.sin(a0)),
      cy + radius * (Math.sin(a0) + k * Math.cos(a0)),
    );
    const [c2x, c2y] = at(
      cx + radius * (Math.cos(a1) + k * Math.sin(a1)),
      cy + radius * (Math.sin(a1) - k * Math.cos(a1)),
    );
    const [p3x, p3y] = at(cx + radius * Math.cos(a1), cy + radius * Math.sin(a1));
    curves.push([p0x, p0y, c1x, c1y, c2x, c2y, p3x, p3y]);
  }
  return curves;
}

/**
 * The curves of one edge from A to B. `bulge` says which way a tab with sign +1 points. With no spec the edge is flat.
 * A tab is a round knob on a narrowed neck, with smooth shoulders where it leaves the edge.
 */
export function edgeCurves(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  bulge: { x: number; y: number },
  spec: EdgeSpec | null,
): Curve[] {
  if (!spec) return [line(ax, ay, bx, by)];
  const length = Math.hypot(bx - ax, by - ay);
  const tx = (bx - ax) / length;
  const ty = (by - ay) / length;
  const dx = bulge.x * spec.sign;
  const dy = bulge.y * spec.sign;
  /** A point `u` along the edge and `v` out from it, where the tab points. */
  const at = (u: number, v: number): [number, number] => [ax + tx * u + dx * v, ay + ty * u + dy * v];

  const middle = length * (0.5 + spec.shift);
  const neck = length * 0.075 * spec.size;
  const radius = length * 0.12 * spec.size;
  const height = length * 0.26 * spec.size;
  const centre = height - radius;
  const root = Math.sqrt(radius * radius - neck * neck);
  const shoulder = centre - root;
  // The knob is entered at its left, goes over the top and leaves at its right.
  const entry = Math.atan2(-root, -neck);
  const exit = Math.atan2(-root, neck);

  const [startX, startY] = at(0, 0);
  const [a1x, a1y] = at(middle - 2 * neck, 0);
  const [a2x, a2y] = at(middle - neck, shoulder * 0.35);
  const [a3x, a3y] = at(middle - neck, shoulder);
  const [b0x, b0y] = at(middle + neck, shoulder);
  const [b1x, b1y] = at(middle + neck, shoulder * 0.35);
  const [b2x, b2y] = at(middle + 2 * neck, 0);
  const [endX, endY] = at(length, 0);
  const [e1x, e1y] = at(middle - neck, 0);
  const [f1x, f1y] = at(middle + neck, 0);

  return [
    line(startX, startY, a1x, a1y),
    [a1x, a1y, e1x, e1y, a2x, a2y, a3x, a3y],
    // From the left of the knob round the top, which is the way of decreasing angle, to its right.
    ...arcCurves(at, middle, centre, radius, entry + 2 * Math.PI, exit),
    [b0x, b0y, b1x, b1y, f1x, f1y, b2x, b2y],
    line(b2x, b2y, endX, endY),
  ];
}

/** The same curves walked the other way. */
export const reversed = (curves: readonly Curve[]): Curve[] =>
  [...curves].reverse().map(([x0, y0, x1, y1, x2, y2, x3, y3]) => [x3, y3, x2, y2, x1, y1, x0, y0] as const);

/**
 * The outline of the piece at a column and a row, as an SVG path in the picture's coordinates, clockwise from its
 * top-left corner. Each shared edge is walked from the same end by both pieces, so they follow it identically.
 */
export function piecePath(
  column: number,
  row: number,
  cellWidth: number,
  cellHeight: number,
  edges: Edges,
  /** Move the whole path by this much, so that the piece is drawn at the origin of its own canvas. */
  offset: { x: number; y: number } = { x: 0, y: 0 },
): string {
  const x0 = column * cellWidth;
  const y0 = row * cellHeight;
  const x1 = x0 + cellWidth;
  const y1 = y0 + cellHeight;
  const top = edgeCurves(x0, y0, x1, y0, { x: 0, y: 1 }, edges.horizontal[row]?.[column] ?? null);
  const right = edgeCurves(x1, y0, x1, y1, { x: 1, y: 0 }, edges.vertical[row]?.[column + 1] ?? null);
  const bottom = reversed(edgeCurves(x0, y1, x1, y1, { x: 0, y: 1 }, edges.horizontal[row + 1]?.[column] ?? null));
  const left = reversed(edgeCurves(x0, y0, x0, y1, { x: 1, y: 0 }, edges.vertical[row]?.[column] ?? null));
  const round = (n: number) => Math.round(n * 100) / 100;
  const [firstX, firstY] = [top[0]?.[0] ?? x0, top[0]?.[1] ?? y0];
  const commands = [...top, ...right, ...bottom, ...left].map(
    ([, , c1x, c1y, c2x, c2y, ex, ey]) =>
      `C${round(c1x - offset.x)} ${round(c1y - offset.y)} ${round(c2x - offset.x)} ${round(c2y - offset.y)} ${round(ex - offset.x)} ${round(ey - offset.y)}`,
  );
  return `M${round(firstX - offset.x)} ${round(firstY - offset.y)}${commands.join('')}Z`;
}

/** How far a tab reaches beyond its piece's cell, as a share of the larger side: room to draw the piece in. */
export const TAB_REACH = 0.3;
