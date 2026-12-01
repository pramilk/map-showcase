import type { GraphTile } from './GraphTile';
import { EDGE_MOTORWAY, NODE_DEGREE_SHIFT, NODE_PASS_THROUGH, NODE_SIGNAL, NODE_STOP } from './graphFormat';

// Turn and obstacle penalties from OSRM's car profile, as calibrated in Topaz.
const SIGNAL_S = 2;
const STOP_S = 2;
const TURN_PENALTY_S = 7.5;
const TURN_BIAS = 1.075;
const U_TURN_S = 20;
const U_TURN_DEG = 150;

/** Signed turn angle in degrees between two 8-bit bearings: 0 straight, + right, - left. */
export function turnAngle(inBearing: number, outBearing: number): number {
  return (((((outBearing - inBearing + 128) % 256) + 256) % 256) - 128) * (360 / 256);
}

function turnSeconds(nodeFlags: number, inBearing: number, outBearing: number): number {
  let seconds = nodeFlags & NODE_SIGNAL ? SIGNAL_S : nodeFlags & NODE_STOP ? STOP_S : 0;
  const angle = turnAngle(inBearing, outBearing);
  const uTurn = Math.abs(angle) > U_TURN_DEG;
  if (nodeFlags >> NODE_DEGREE_SHIFT >= 3 || uTurn) {
    seconds +=
      angle >= 0
        ? TURN_PENALTY_S / (1 + Math.exp(-((13 / TURN_BIAS) * (angle / 180) - 6.5 * TURN_BIAS)))
        : TURN_PENALTY_S / (1 + Math.exp(-(13 * TURN_BIAS * (-angle / 180) - 6.5 / TURN_BIAS)));
    if (uTurn) seconds += U_TURN_S;
  }
  return seconds;
}

/**
 * Seconds to drive edge `k`, arriving at its start node on bearing `inBearing` (-1 at the origin).
 * Includes the penalty for the turn at that node. The caller checks that cars may use the edge.
 */
export function carSeconds(
  tile: GraphTile,
  nodeFlags: number,
  k: number,
  inBearing: number,
  inMotorway: boolean,
): number {
  const drive = tile.len[k]! / (tile.carKmh[k]! / 3.6);
  if (inBearing < 0 || nodeFlags & NODE_PASS_THROUGH) return drive;
  // Free-flowing motorway junctions cost nothing.
  if (inMotorway && tile.edgeFlags[k]! & EDGE_MOTORWAY) return drive;
  return drive + turnSeconds(nodeFlags, inBearing, tile.brgStart[k]!);
}
