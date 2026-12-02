// The paths vehicles take (GTFS shapes.txt), made small enough to send: fewer points where a line runs straight, and,
// for each stop of a pattern, the point of its shape it stands at, so a ride can be cut from the shape.

/** Points closer than this to the simplified line are dropped: well under the width of a drawn route. */
export const SIMPLIFY_METRES = 3;

/** Points in flat metres; `keep` says which to keep (Douglas-Peucker). */
export function simplify(xs: readonly number[], ys: readonly number[], tolerance = SIMPLIFY_METRES): number[] {
  const count = xs.length;
  if (count <= 2) return Array.from({ length: count }, (_, i) => i);
  const keep = new Uint8Array(count);
  keep[0] = 1;
  keep[count - 1] = 1;
  const stack: [number, number][] = [[0, count - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop() as [number, number];
    const ax = xs[first] as number;
    const ay = ys[first] as number;
    const dx = (xs[last] as number) - ax;
    const dy = (ys[last] as number) - ay;
    const length = Math.hypot(dx, dy);
    let farthest = -1;
    let distance = tolerance;
    for (let i = first + 1; i < last; i++) {
      const px = (xs[i] as number) - ax;
      const py = (ys[i] as number) - ay;
      const off = length === 0 ? Math.hypot(px, py) : Math.abs(px * dy - py * dx) / length;
      if (off > distance) {
        distance = off;
        farthest = i;
      }
    }
    if (farthest >= 0) {
      keep[farthest] = 1;
      stack.push([first, farthest], [farthest, last]);
    }
  }
  const kept: number[] = [];
  for (let i = 0; i < count; i++) if (keep[i]) kept.push(i);
  return kept;
}

/**
 * For each stop, in order, the segment of the shape nearest it (segment i runs from point i to point i + 1), never
 * going back along the shape: a line that passes the same place twice, such as a loop, is cut where the vehicle actually
 * is at that stop. A ride is then the stop, the points between, and the next stop, so it reaches both stops even where
 * the shape has few points.
 */
export function stopCuts(
  shapeX: readonly number[],
  shapeY: readonly number[],
  stopX: readonly number[],
  stopY: readonly number[],
): number[] {
  const cuts: number[] = [];
  const last = Math.max(0, shapeX.length - 2);
  let from = 0;
  for (let s = 0; s < stopX.length; s++) {
    const x = stopX[s] as number;
    const y = stopY[s] as number;
    let best = from;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let i = from; i <= last; i++) {
      const distance = toSegment(
        x,
        y,
        shapeX[i] as number,
        shapeY[i] as number,
        shapeX[i + 1] ?? (shapeX[i] as number),
        shapeY[i + 1] ?? (shapeY[i] as number),
      );
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
      // Far past the stop and moving away: what follows belongs to later stops.
      if (distance > bestDistance + 2000) break;
    }
    cuts.push(best);
    from = best;
  }
  return cuts;
}

/** Distance from a point to the segment from (ax, ay) to (bx, by). */
function toSegment(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length));
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}
