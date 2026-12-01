import type { DeliverySettings } from './DeliverySettings';
import { type LeftOut, planDelivery } from './planDelivery';
import type { RoutingProblem } from './RoutingProblem';
import type { StopRules } from './Stop';
import type { RouteTotals, Visit } from './walkRoute';

/** Extra time a plan takes compared with one that is not held to something. */
export interface Added {
  driveSeconds: number;
  finishSeconds: number;
}

export interface PlanCosts {
  /** What all priorities, windows and ordering rules add; null when there are none. */
  rules: Added | null;
  /** What the priorities alone add, and what they buy; null when there are none. */
  priority: (Added & { earlierSeconds: number }) | null;
  /** For a hand-set order: what it adds compared with the best order found. */
  ownOrder?: Added;
}

const hasRules = ({ priority, place, after, from, to }: StopRules) =>
  priority === true || place !== undefined || after !== undefined || from !== undefined || to !== undefined;

const added = (held: RouteTotals, free: RouteTotals): Added => ({
  // The search can miss the best route by a little, so a difference below zero means none.
  driveSeconds: Math.max(0, held.driveSeconds - free.driveSeconds),
  finishSeconds: Math.max(0, held.finish - free.finish),
});

/**
 * Plans the run again without its priorities, and without any rules, to say what each costs compared with `plan`.
 * Left until after that plan is shown, as it takes as long again.
 */
export function planCosts(
  stops: readonly StopRules[],
  travel: RoutingProblem['travel'],
  settings: DeliverySettings,
  excluded: ReadonlyMap<number, LeftOut>,
  plan: { totals: RouteTotals; visits: readonly Visit[] },
): PlanCosts {
  const replan = (rules: readonly StopRules[]) => planDelivery(rules, travel, settings, excluded);
  if (settings.keepOrder) {
    const best = planDelivery(stops, travel, { ...settings, keepOrder: false }, excluded);
    return { rules: null, priority: null, ownOrder: added(plan.totals, best.totals) };
  }
  const priorities = stops.flatMap((stop, index) => (stop.priority ? [index] : []));

  let priority: PlanCosts['priority'] = null;
  if (priorities.length > 0) {
    const without = replan(stops.map(({ priority: _, ...rest }) => rest));
    const meanArrival = (visits: readonly { stop: number; arrive: number }[]) => {
      const own = visits.filter((visit) => priorities.includes(visit.stop));
      return own.reduce((sum, visit) => sum + visit.arrive, 0) / (own.length || 1);
    };
    priority = {
      ...added(plan.totals, without.totals),
      earlierSeconds: Math.max(0, meanArrival(without.visits) - meanArrival(plan.visits)),
    };
  }

  const rules = stops.some(hasRules)
    ? added(plan.totals, replan(stops.map(({ serviceMinutes }) => ({ serviceMinutes }))).totals)
    : null;
  return { rules, priority };
}
