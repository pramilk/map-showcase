import { sphericalDistance } from '../../../shared/geo/geodesy';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { DrawnLeg } from '../../../shared/path/PathGeometry';

export interface PathSample {
  point: LatLon;
  /** Distance along the path. */
  metres: number;
}

/** The legs as one line, each vertex with its distance along the path. */
function vertices(legs: readonly DrawnLeg[]): PathSample[] {
  const out: PathSample[] = [];
  let before = 0;
  for (const leg of legs) {
    let along = 0;
    const own = leg.line.map((point, i) => {
      const previous = leg.line[i - 1];
      if (previous) along += sphericalDistance(previous, point);
      return { point, metres: along };
    });
    // A drawn line's own length differs slightly from the leg's measured length; scale to the latter.
    const scale = leg.metres / (along || 1);
    for (const vertex of own) out.push({ point: vertex.point, metres: before + vertex.metres * scale });
    before += leg.metres;
  }
  return out;
}

/** Between two nearby vertices, so blending coordinates is accurate enough. Takes the short way round. */
function between(from: PathSample, to: PathSample, metres: number): LatLon {
  const t = Math.min(1, Math.max(0, (metres - from.metres) / (to.metres - from.metres || 1)));
  const turn = to.point.lon - from.point.lon;
  return {
    lat: from.point.lat + (to.point.lat - from.point.lat) * t,
    lon: from.point.lon + (turn - Math.round(turn / 360) * 360) * t,
  };
}

/** `count` places spread evenly along the path; one for a path that is a single point. */
export function samplePath(start: LatLon | undefined, legs: readonly DrawnLeg[], count: number): PathSample[] {
  if (!start) return [];
  const line = vertices(legs);
  const length = line.at(-1)?.metres ?? 0;
  if (length === 0) return [{ point: start, metres: 0 }];

  let i = 1;
  return Array.from({ length: count }, (_, n) => {
    const metres = (length * n) / (count - 1);
    while (i < line.length - 1 && (line[i]?.metres ?? length) < metres) i++;
    const from = line[i - 1];
    const to = line[i];
    return { point: from && to ? between(from, to, metres) : start, metres };
  });
}
