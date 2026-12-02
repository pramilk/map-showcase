import { formatClock, formatDuration } from './formatTime';
import type { Journey } from './journeys';

/** A journey as lines of text, to paste into a message: when to leave, each leg, and when you arrive. */
export function journeyText(journey: Journey, fromName: string | null, toName: string | null): string {
  const lines = [
    `${fromName ?? 'A'} to ${toName ?? 'B'}: ${formatClock(journey.depart)} to ${formatClock(journey.arrive)}, ${formatDuration(journey.arrive - journey.depart)}`,
  ];
  for (const leg of journey.legs) {
    if (leg.kind === 'walk') {
      lines.push(
        `${formatClock(leg.depart)} Walk ${formatDuration(leg.arrive - leg.depart)} to ${leg.to?.name ?? toName ?? 'B'}`,
      );
    } else {
      lines.push(
        `${formatClock(leg.depart)} ${leg.route} towards ${leg.headsign || leg.to.name} from ${leg.from.name}, ` +
          `${leg.stops} ${leg.stops === 1 ? 'stop' : 'stops'} to ${leg.to.name} (${formatClock(leg.arrive)})`,
      );
    }
  }
  lines.push(`${formatClock(journey.arrive)} Arrive`);
  return lines.join('\n');
}
