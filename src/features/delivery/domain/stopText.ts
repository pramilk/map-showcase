// How stops are written in the list, on pins and in popups.
import { formatDuration } from '../../../shared/path/formatDuration';
import { formatClock } from './clockTime';
import type { DeliveryPlan } from './DeliveryPlan';
import type { Stop } from './Stop';
import type { Visit } from './walkRoute';

/** The given name, or the place's coordinates. */
export const stopName = ({ point, name }: Stop): string => name ?? `${point.lat.toFixed(4)}, ${point.lon.toFixed(4)}`;

/** What each stop's pin says: its visit number once planned ("!" if left out), otherwise its entry number. */
export function stopLabels(stops: readonly Stop[], plan: DeliveryPlan | null): string[] {
  return stops.map((_, index) => {
    if (!plan) return String(index + 1);
    const visit = plan.visits.findIndex((candidate) => candidate.stop === index);
    return visit < 0 ? '!' : String(visit + 1);
  });
}

/** The short notes under a stop's name: its rules, and what the plan says about it. */
export function stopTags(
  stop: Stop,
  visit: Visit | undefined,
  leftOut: boolean,
  titleOf: (index: number) => string,
): { text: string; warning?: boolean; priority?: boolean }[] {
  const { priority, place, after, from, to, serviceMinutes } = stop;
  const rules = [
    place === 'first' && 'Among the first',
    place === 'last' && 'Among the last',
    typeof place === 'number' && `Always number ${place}`,
    after !== undefined && `After ${titleOf(after)}`,
    from !== undefined && `From ${formatClock(from)}`,
    to !== undefined && `By ${formatClock(to)}`,
    serviceMinutes !== undefined && `${serviceMinutes} min here`,
  ].flatMap((text) => (text ? [{ text }] : []));
  const found = [
    leftOut && { text: 'Not on the route', warning: true },
    visit && visit.waitSeconds >= 60 && { text: `Waits ${formatDuration(visit.waitSeconds)}` },
    visit && visit.lateSeconds > 0 && { text: `Late by ${formatDuration(visit.lateSeconds)}`, warning: true },
  ].flatMap((tag) => (tag ? [tag] : []));
  // Priority comes first, so it is seen at a glance.
  return [...(priority ? [{ text: 'Priority', priority: true }] : []), ...found, ...rules];
}
