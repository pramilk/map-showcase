import { type DistanceUnit, formatDistance } from '../../../shared/path/distanceUnits';
import { formatDuration } from '../../../shared/path/formatDuration';
import { formatClock } from '../domain/clockTime';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import type { ReactNode } from 'react';
import type { DeliverySettings } from '../domain/DeliverySettings';
import type { PlanCosts } from '../domain/planCosts';
import { describeCosts } from '../domain/describeCosts';
import { describeProblems } from '../domain/describePlan';

interface Props {
  plan: DeliveryPlan;
  settings: DeliverySettings;
  unit: DistanceUnit;
  nameOf: (stop: number) => string;
  /** The stops flagged as priority. */
  priorities: ReadonlySet<number>;
  /** Null while still being worked out. */
  costs: PlanCosts | null;
  /** What can be done with the plan, shown beside the time. */
  action?: ReactNode;
}

/** The answer at a glance: when the run ends, what it takes, and anything that needs attention. */
export function PlanSummary({ plan, settings, unit, nameOf, priorities, costs, action }: Props) {
  const { totals, visits } = plan;
  const problems = describeProblems(plan, settings, nameOf);
  const flagged = visits.filter((visit) => priorities.has(visit.stop));
  const lastPriority = Math.max(...flagged.map((visit) => visit.arrive));
  return (
    <section aria-label="Plan" className="flex flex-col gap-2 rounded-xl bg-tint p-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
            {settings.returnToStart ? 'Back at the start' : 'Last stop done'}
          </p>
          <p>
            <strong className="font-display text-3xl font-bold tracking-tight tabular-nums">
              {formatClock(totals.finish / 60)}
            </strong>
          </p>
        </div>
        {action}
      </div>
      <p className="text-sm text-muted tabular-nums">
        {visits.length} {visits.length === 1 ? 'stop' : 'stops'} ·{' '}
        {formatDuration(totals.finish - settings.departAt * 60)} in all · {formatDuration(totals.driveSeconds)} driving
        · {formatDistance(totals.metres, unit)}
      </p>
      {flagged.length > 0 && (
        <p className="text-sm font-semibold text-priority tabular-nums">
          ⚑ {flagged.length === 1 ? 'Priority stop' : `All ${flagged.length} priority stops`} reached by{' '}
          {formatClock(lastPriority / 60)}
        </p>
      )}
      {costs
        ? describeCosts(costs).map((line) => (
            <p key={line} className="text-sm tabular-nums">
              {line}
            </p>
          ))
        : visits.length > 1 && <p className="text-sm text-muted">Working out what your rules cost…</p>}
      {problems.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1.5 border-t border-line pt-2 text-sm font-medium text-route">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">Times are estimates without live traffic.</p>
    </section>
  );
}
