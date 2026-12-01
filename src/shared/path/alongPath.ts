import { sphericalDistance } from '../geo/geodesy';
import type { LatLon } from '../geo/LatLon';
import type { DrawnLeg } from './PathGeometry';

/** A place on the drawn path. */
export interface PathPosition {
  point: LatLon;
  /** Distance from the first point, along the path. */
  metres: number;
  /** Travel time from the first point; null on straight lines. */
  seconds: number | null;
  /** The leg it is on: 0 runs from point 1 to point 2. */
  leg: number;
}

interface Vertex {
  point: LatLon;
  /** Distance within its leg, scaled to the leg's measured length. */
  within: number;
}

function vertices(leg: DrawnLeg): Vertex[] {
  let along = 0;
  const own = leg.line.map((point, i) => {
    const previous = leg.line[i - 1];
    if (previous) along += sphericalDistance(previous, point);
    return { point, within: along };
  });
  const scale = leg.metres / (along || 1);
  return own.map((vertex) => ({ point: vertex.point, within: vertex.within * scale }));
}

const turn = (from: number, to: number) => to - from - Math.round((to - from) / 360) * 360;

const blend = (a: LatLon, b: LatLon, t: number): LatLon => ({
  lat: a.lat + (b.lat - a.lat) * t,
  lon: a.lon + turn(a.lon, b.lon) * t,
});

/** Walks the legs and returns the best candidate, by a score where lower is better. */
function search(
  legs: readonly DrawnLeg[],
  candidate: (from: Vertex, to: Vertex, before: number) => { point: LatLon; within: number; score: number },
): PathPosition | null {
  let best: (PathPosition & { score: number }) | null = null;
  let before = 0;
  let time = 0;
  let timed = true;
  legs.forEach((leg, index) => {
    const line = vertices(leg);
    for (let i = 1; i < line.length; i++) {
      const found = candidate(line[i - 1] as Vertex, line[i] as Vertex, before);
      if (best && found.score >= best.score) continue;
      const share = leg.metres > 0 ? found.within / leg.metres : 0;
      best = {
        point: found.point,
        metres: before + found.within,
        seconds: timed && leg.seconds !== null ? time + leg.seconds * share : null,
        leg: index,
        score: found.score,
      };
    }
    before += leg.metres;
    timed &&= leg.seconds !== null;
    time += leg.seconds ?? 0;
  });
  if (!best) return null;
  const { score: _, ...position } = best as PathPosition & { score: number };
  return position;
}

/** The place on the path closest to a point, such as the pointer. */
export function nearestOnPath(legs: readonly DrawnLeg[], point: LatLon): PathPosition | null {
  const flatten = Math.cos((point.lat * Math.PI) / 180);
  return search(legs, (from, to) => {
    const ax = turn(point.lon, from.point.lon) * flatten;
    const ay = from.point.lat - point.lat;
    const dx = turn(from.point.lon, to.point.lon) * flatten;
    const dy = to.point.lat - from.point.lat;
    const t = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    return {
      point: blend(from.point, to.point, t),
      within: from.within + (to.within - from.within) * t,
      score: Math.hypot(ax + dx * t, ay + dy * t),
    };
  });
}

/** The place a given distance along the path. */
export function positionAt(legs: readonly DrawnLeg[], metres: number): PathPosition | null {
  return search(legs, (from, to, before) => {
    const target = metres - before;
    const within = Math.min(to.within, Math.max(from.within, target));
    const t = (within - from.within) / (to.within - from.within || 1);
    return { point: blend(from.point, to.point, t), within, score: Math.abs(target - within) };
  });
}
