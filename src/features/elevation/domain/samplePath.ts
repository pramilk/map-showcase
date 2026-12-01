import { interpolateGreatCircle } from '../../../shared/geo/geodesy';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { GeoPath } from '../../../shared/path/GeoPath';

export interface PathSample {
  point: LatLon;
  /** Distance along the path. */
  metres: number;
}

/** About `count` points spread evenly along the path, always including every point the user placed. */
export function samplePath(path: GeoPath, count: number): PathSample[] {
  const [first] = path.points;
  if (!first) return [];
  const samples: PathSample[] = [{ point: first, metres: 0 }];
  let before = 0;
  for (const leg of path.legs) {
    const share = path.totalMetres > 0 ? leg.metres / path.totalMetres : 0;
    const steps = Math.max(1, Math.round(share * (count - 1)));
    const points = interpolateGreatCircle(leg.from, leg.to, steps).slice(1);
    points.forEach((point, index) => {
      samples.push({ point, metres: before + (leg.metres * (index + 1)) / points.length });
    });
    before += leg.metres;
  }
  return samples;
}
