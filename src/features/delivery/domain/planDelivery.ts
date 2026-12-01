import { brokenRules } from './brokenRules';
import type { DeliveryPlan, LeftOut } from './DeliveryPlan';
import type { DeliverySettings } from './DeliverySettings';
import { optimizeStops } from './optimizeStops';
import type { RoutingProblem } from './RoutingProblem';
import type { StopRules } from './Stop';
import { type Visit, walkRoute } from './walkRoute';

const hasRules = ({ priority, place, after, from, to }: StopRules) =>
  priority === true || place !== undefined || after !== undefined || from !== undefined || to !== undefined;

export interface OrderedDelivery extends Omit<DeliveryPlan, 'legs'> {
  /** Places in the order driven, as indices into the travel matrix (0 is the start). */
  path: number[];
}

/**
 * Orders the stops that can be served and times the route. `excluded` are stops already known to be unservable; stops
 * without a way both from and back to the start are left out as well.
 */
export function planDelivery(
  stops: readonly StopRules[],
  travel: RoutingProblem['travel'],
  settings: DeliverySettings,
  excluded: ReadonlyMap<number, LeftOut> = new Map(),
): OrderedDelivery {
  const leftOut: OrderedDelivery['leftOut'] = [];
  const kept = stops.flatMap((_, stop) => {
    const reason = excluded.get(stop) ?? (travel[0]?.[stop + 1] && travel[stop + 1]?.[0] ? null : 'noWay');
    if (!reason) return [stop];
    leftOut.push({ stop, reason });
    return [];
  });

  // The problem for the kept stops only, numbered from 0.
  const rules = kept.map((stop) => {
    const { after, ...rest } = stops[stop]!;
    const earlier = after === undefined ? -1 : kept.indexOf(after);
    return earlier < 0 ? rest : { ...rest, after: earlier };
  });
  const places = [0, ...kept.map((stop) => stop + 1)];
  const problem: RoutingProblem = {
    stops: rules,
    travel: places.map((from) => places.map((to) => travel[from]![to]!)),
    settings,
  };

  const order = optimizeStops(problem);
  const visits: Visit[] = [];
  const totals = walkRoute(problem, order, (visit) => visits.push({ ...visit, stop: kept[visit.stop]! }));

  let rulesCost: OrderedDelivery['rulesCost'] = null;
  if (rules.some(hasRules)) {
    const free = { ...problem, stops: rules.map(({ serviceMinutes }) => ({ serviceMinutes })) };
    const best = walkRoute(free, optimizeStops(free));
    rulesCost = {
      driveSeconds: Math.max(0, totals.driveSeconds - best.driveSeconds),
      finishSeconds: Math.max(0, totals.finish - best.finish),
    };
  }

  const returns = settings.returnToStart && order.length > 0;
  return {
    path: [0, ...visits.map(({ stop }) => stop + 1), ...(returns ? [0] : [])],
    visits,
    totals,
    broken: brokenRules(rules, order).map(({ stop, rule }) => ({ stop: kept[stop]!, rule })),
    leftOut,
    rulesCost,
  };
}
