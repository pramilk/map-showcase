import { checkOrder } from './brokenRules';
import type { RoutingProblem } from './RoutingProblem';
import { walkRoute } from './walkRoute';

/** Driving also costs a little on its own, so that waiting is preferred to driving around until a window opens. */
const DRIVE_WEIGHT = 0.1;
/** "Earlier if practical": a minute of extra time is accepted for two minutes earlier at the priority stops. */
const PRIORITY_WEIGHT = 0.5;
/** Windows come before saving time: first as few late stops as possible, then as little lateness. */
const LATE_STOP_COST = 36_000;
const LATE_SECOND_COST = 50;
/** Ordering rules come before windows. */
const BROKEN_RULE_COST = 1e7;
const MISSING_LEG_COST = 1e9;

/** What the optimizer makes as small as it can, in seconds and penalty seconds. */
export function routeCost(problem: RoutingProblem, order: readonly number[]): number {
  const totals = walkRoute(problem, order);
  let brokenSteps = 0;
  checkOrder(problem.stops, order, (_stop, _rule, steps) => {
    brokenSteps += steps;
  });
  return (
    totals.finish -
    problem.settings.departAt * 60 +
    DRIVE_WEIGHT * totals.driveSeconds +
    PRIORITY_WEIGHT * totals.priorityArrival +
    LATE_STOP_COST * totals.lateStops +
    LATE_SECOND_COST * totals.lateSeconds +
    BROKEN_RULE_COST * brokenSteps +
    MISSING_LEG_COST * totals.missingLegs
  );
}
