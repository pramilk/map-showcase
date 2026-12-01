import { formatDuration } from '../../../shared/path/formatDuration';
import type { PlanCosts } from './planCosts';

const MINUTE = 60;

/** What priorities and rules cost, in plain sentences. */
export function describeCosts({ rules, priority, ownOrder }: PlanCosts): string[] {
  if (ownOrder) {
    return [
      ownOrder.finishSeconds < MINUTE
        ? 'Your order is as quick as the best one found.'
        : `Your order takes ${formatDuration(ownOrder.finishSeconds)} longer than the best one found.`,
    ];
  }
  const lines: string[] = [];
  if (priority) {
    const { driveSeconds, finishSeconds, earlierSeconds } = priority;
    const extra = Math.max(driveSeconds, finishSeconds);
    const cost =
      extra < MINUTE
        ? 'Priority costs no extra time'
        : `Priority costs ${formatDuration(finishSeconds)} (${formatDuration(driveSeconds)} more driving)`;
    const gain = earlierSeconds < MINUTE ? '' : `, and reaches those stops ${formatDuration(earlierSeconds)} earlier`;
    lines.push(`${cost}${gain}.`);
  }
  // With nothing but priorities, the line above has said it all.
  const others = rules && (!priority || rules.driveSeconds - priority.driveSeconds >= MINUTE);
  if (others) {
    const extra = formatDuration(rules.driveSeconds);
    lines.push(
      rules.driveSeconds < MINUTE
        ? 'Your rules add no driving.'
        : // The total includes what priority cost, so after that sentence it must say it is the whole.
          priority
          ? `Together with your other rules, that is ${extra} more driving than with no rules.`
          : `Your rules add ${extra} of driving compared with no rules.`,
    );
  }
  return lines;
}
