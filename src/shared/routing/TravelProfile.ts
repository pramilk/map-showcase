import type { GraphTile } from './GraphTile';

/** How one way of travelling uses the road graph. Add a mode by adding an implementation. */
export interface TravelProfile {
  /** Edges this traveller may use: those with any of these access bits. */
  readonly access: number;
  /** Turn restrictions that bind this traveller. */
  readonly restrictions: number;
  /** Never travels faster than this; A* relies on it. */
  readonly maxMetresPerSecond: number;
  /** Seconds to take edge `k`, arriving at its start node on bearing `inBearing` (-1 at the origin). */
  seconds(tile: GraphTile, nodeFlags: number, k: number, inBearing: number, inMotorway: boolean): number;
}
