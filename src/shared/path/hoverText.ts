import type { PathPosition } from './alongPath';
import { type DistanceUnit, formatDistance } from './distanceUnits';
import { formatDuration } from './formatDuration';

/** What the popup says about a place on the path, before anything a tool adds. */
export function hoverText(position: PathPosition, unit: DistanceUnit): string[] {
  const lines = [
    `Between points ${position.leg + 1} and ${position.leg + 2}`,
    `${formatDistance(position.metres, unit)} from point 1`,
  ];
  if (position.seconds !== null) lines.push(`About ${formatDuration(position.seconds)} from point 1`);
  return lines;
}
