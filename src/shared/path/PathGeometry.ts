import { interpolateGreatCircle } from '../geo/geodesy';
import type { LatLon } from '../geo/LatLon';
import type { PlannedLeg } from '../routing/RoutePlanner';
import type { GeoPath } from './GeoPath';

export interface DrawnLeg {
  /** The way between two points, as drawn. */
  line: readonly LatLon[];
  metres: number;
  /** Travel time; null for a straight line, which has none. */
  seconds: number | null;
}

const SEGMENTS_PER_LEG = 64;

/** Great-circle legs between the points. */
export function straightLegs(path: GeoPath): DrawnLeg[] {
  return path.legs.map((leg) => ({
    line: interpolateGreatCircle(leg.from, leg.to, SEGMENTS_PER_LEG),
    metres: leg.metres,
    seconds: null,
  }));
}

export const routedLegs = (legs: readonly PlannedLeg[]): DrawnLeg[] => legs.map((leg) => ({ ...leg }));

export const totalMetres = (legs: readonly DrawnLeg[]) => legs.reduce((sum, leg) => sum + leg.metres, 0);

/** Null for straight lines. */
export const totalSeconds = (legs: readonly DrawnLeg[]): number | null =>
  legs.length > 0 && legs.every((leg) => leg.seconds !== null)
    ? legs.reduce((sum, leg) => sum + (leg.seconds ?? 0), 0)
    : null;
