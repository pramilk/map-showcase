import { COORD_SCALE } from './graphFormat';

const METRES_PER_DEGREE = 111_132;

/**
 * A* estimate of the time still to go: the straight line to the goal at the fastest speed the traveller ever has.
 * It never overestimates, so the route found is the same one Dijkstra would find.
 */
export function remainingSeconds(
  goal: { lat: number; lon: number },
  maxMetresPerSecond: number,
): (lon: number, lat: number) => number {
  const goalLon = goal.lon * COORD_SCALE;
  const goalLat = goal.lat * COORD_SCALE;
  const perLat = METRES_PER_DEGREE / COORD_SCALE;
  const perLon = perLat * Math.cos((goal.lat * Math.PI) / 180);
  // A flat-earth distance can be a shade long at these scales; trim it so it stays an underestimate.
  const toSeconds = 0.99 / maxMetresPerSecond;
  return (lon, lat) => Math.hypot((lon - goalLon) * perLon, (lat - goalLat) * perLat) * toSeconds;
}
