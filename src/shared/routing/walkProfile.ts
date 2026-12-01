import { ACCESS_WALK } from './graphFormat';
import type { TravelProfile } from './TravelProfile';

/** 5.1 km/h. */
export const WALK_METRES_PER_SECOND = 5.1 / 3.6;
/** Hill factors are stored times 64. */
export const FLAT_HILL = 64;

export const walkProfile: TravelProfile = {
  access: ACCESS_WALK,
  restrictions: 0,
  // The graph builder lets a gentle descent take as little as 0.83 of the flat time.
  maxMetresPerSecond: WALK_METRES_PER_SECOND / 0.83,
  seconds: (tile, _nodeFlags, k) => (tile.len[k]! / WALK_METRES_PER_SECOND) * (tile.walkHill[k]! / FLAT_HILL),
};
