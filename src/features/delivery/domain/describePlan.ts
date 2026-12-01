import type { RuleKind } from './brokenRules';
import { formatClock } from './clockTime';
import type { DeliveryPlan, LeftOut } from './DeliveryPlan';
import type { DeliverySettings } from './DeliverySettings';

/** What is wrong with a stop that is not on the route, and what to do about it. */
const LEFT_OUT: Record<LeftOut, [why: string, remedy: string]> = {
  noRoad: ['is too far from any road', ' Move its pin closer to one.'],
  noWay: ['cannot be reached by road and left again', ' Move its pin.'],
  tooFar: ['is more than 150 km (93 mi) in a straight line from the start', ''],
};

const BROKEN: Record<RuleKind, string> = {
  first: 'could not be among the first stops',
  last: 'could not be among the last stops',
  place: 'could not keep its position',
  after: 'could not come after the stop it should follow',
};

const minutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** What the driver should know before leaving, most important first. `nameOf` names a stop by its index. */
export function describeProblems(
  plan: DeliveryPlan,
  settings: DeliverySettings,
  nameOf: (stop: number) => string,
): string[] {
  const left = plan.leftOut.map(({ stop, reason }) => {
    const [why, remedy] = LEFT_OUT[reason];
    return `${nameOf(stop)} ${why}, so it is not on the route.${remedy}`;
  });
  const broken = plan.broken.map(
    ({ stop, rule }) => `${nameOf(stop)} ${BROKEN[rule]}: the rules contradict each other.`,
  );
  const late = plan.visits.flatMap(({ stop, lateSeconds }) =>
    lateSeconds > 0 ? [`${nameOf(stop)} is reached ${minutes(lateSeconds)} min after its deadline.`] : [],
  );
  const { shiftEndsAt } = settings;
  const over = shiftEndsAt === undefined ? 0 : plan.totals.finish - shiftEndsAt * 60;
  const overtime =
    shiftEndsAt !== undefined && over > 0
      ? [`The run ends ${minutes(over)} min after ${formatClock(shiftEndsAt)}.`]
      : [];
  return [...left, ...broken, ...late, ...overtime];
}
