import { turnAngle } from './carCost';
import { ACCESS_BIKE, ACCESS_WALK, NODE_PASS_THROUGH, NODE_SIGNAL } from './graphFormat';
import type { TravelProfile } from './TravelProfile';
import { FLAT_HILL, WALK_METRES_PER_SECOND } from './walkProfile';

// Turn and signal penalties from OSRM's bicycle profile, as calibrated in Topaz.
const TURN_PENALTY_S = 6;
const TURN_BIAS = 1.4;
const SIGNAL_S = 2;
const U_TURN_S = 20;
const U_TURN_DEG = 150;
/** Pushing a bike over a walk-only stretch, such as steps, is slower than walking. */
const DISMOUNT_FACTOR = 1.5;

export const bikeProfile: TravelProfile = {
  access: ACCESS_BIKE | ACCESS_WALK,
  restrictions: ACCESS_BIKE,
  // 18 km/h roads, up to 2.2 times faster downhill.
  maxMetresPerSecond: (18 * 2.25) / 3.6,
  seconds(tile, nodeFlags, k, inBearing) {
    const metres = tile.len[k]!;
    const ride = tile.access[k]! & ACCESS_BIKE;
    let seconds = ride
      ? (metres / (tile.bikeKmh[k]! / 3.6)) * (tile.bikeHill[k]! / FLAT_HILL)
      : (metres / WALK_METRES_PER_SECOND) * (tile.walkHill[k]! / FLAT_HILL) * DISMOUNT_FACTOR;
    if (inBearing >= 0 && !(nodeFlags & NODE_PASS_THROUGH)) {
      const angle = turnAngle(inBearing, tile.brgStart[k]!);
      const quarter = (angle / 90) ** 2 * TURN_PENALTY_S;
      seconds += angle >= 0 ? quarter / TURN_BIAS : quarter * TURN_BIAS;
      if (Math.abs(angle) > U_TURN_DEG) seconds += U_TURN_S;
      if (nodeFlags & NODE_SIGNAL) seconds += SIGNAL_S;
    }
    return seconds;
  },
};
