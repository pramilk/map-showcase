import type { LatLon } from '../../../shared/geo/LatLon';
import type { PlannedLeg } from '../../../shared/routing/RoutePlanner';
import type { BrokenRule } from './brokenRules';
import type { DeliverySettings } from './DeliverySettings';
import type { Stop } from './Stop';
import type { RouteTotals, Visit } from './walkRoute';

export interface DeliveryJob {
  start: LatLon;
  stops: readonly Stop[];
  settings: DeliverySettings;
}

/** Why a stop is not on the route. */
export type LeftOut = 'noRoad' | 'noWay' | 'tooFar';

/** A finished route. Stops are named by their index in the job. */
export interface DeliveryPlan {
  visits: Visit[];
  totals: RouteTotals;
  /** The roads to drive, in order: to each visit, then back to the start if asked. */
  legs: PlannedLeg[];
  broken: BrokenRule[];
  leftOut: { stop: number; reason: LeftOut }[];
  /** What priorities, windows and ordering rules add; null when the job has none. */
  rulesCost: { driveSeconds: number; finishSeconds: number } | null;
}

export type DeliveryPhase = 'roads' | 'order' | 'drawing';

export interface DeliveryProgress {
  phase: DeliveryPhase;
  done: number;
  total: number;
}
