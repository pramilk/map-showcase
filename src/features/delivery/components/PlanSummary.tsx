import { type DistanceUnit, formatDistance } from '../../../shared/path/distanceUnits';
import { formatDuration } from '../../../shared/path/formatDuration';
import { formatClock } from '../domain/clockTime';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import type { DeliverySettings } from '../domain/DeliverySettings';
import { describeProblems } from '../domain/describePlan';

interface Props {
  plan: DeliveryPlan;
  settings: DeliverySettings;
  unit: DistanceUnit;
  nameOf: (stop: number) => string;
  /** The stops flagged as priority. */
  priorities: ReadonlySet<number>;
}

/** The answer at a glance: when the run ends, what it takes, and anything that needs attention. */
export function PlanSummary({ plan, settings, unit, nameOf, priorities }: Props) {
  const { totals, visits, rulesCost } = plan;
  const problems = describeProblems(plan, settings, nameOf);
  const flagged = visits.filter((visit) => priorities.has(visit.stop));
  const lastPriority = Math.max(...flagged.map((visit) => visit.arrive));
  const added = rulesCost && Math.round(rulesCost.driveSeconds / 60);
  return (
    <section aria-label="Plan" className="flex flex-col gap-2 rounded-xl bg-tint p-4">
      <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
        {settings.returnToStart ? 'Back at the start' : 'Last stop done'}
      </p>
      <p>
        <strong className="font-display text-3xl font-bold tracking-tight tabular-nums">
          {formatClock(totals.finish / 60)}
        </strong>
      </p>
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
      {added !== null && (
        <p className="text-sm tabular-nums">
          {added > 0 ? `Your rules add ${added} min of driving.` : 'Your rules add no driving.'}
        </p>
      )}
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
