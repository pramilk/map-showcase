import type { PopupContent } from '../map/PopupContent';
import type { PathPosition } from './alongPath';
import { type DistanceUnit, formatDistance } from './distanceUnits';
import { formatDuration } from './formatDuration';

/** What the popup says about a place on the path, before anything a tool adds. */
export function hoverText(position: PathPosition, unit: DistanceUnit): PopupContent {
  const rows: [string, string][] = [['From point 1', formatDistance(position.metres, unit)]];
  if (position.seconds !== null) rows.push(['Time', formatDuration(position.seconds)]);
  return { title: `Between points ${position.leg + 1} and ${position.leg + 2}`, rows };
}
