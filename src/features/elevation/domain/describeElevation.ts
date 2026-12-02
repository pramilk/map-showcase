import type { PopupContent } from '../../../shared/map/PopupContent';
import type { DistanceUnit } from '../../../shared/path/distanceUnits';
import { formatHeight } from '../../../shared/path/formatHeight';
import type { ProfilePoint } from '../hooks/useElevationProfile';
import { profileStats } from './profileStats';

/** Height at a distance along the profile, and the climbing and descending up to there. */
export function describeElevation(
  profile: readonly ProfilePoint[],
  metres: number,
  unit: DistanceUnit,
): PopupContent['rows'] {
  const passed = profile.filter((point) => point.metres <= metres + 1e-6);
  const heights = (passed.length > 0 ? passed : profile.slice(0, 1)).map((point) => point.elevation);
  const stats = profileStats(heights);
  const here = heights.at(-1);
  if (!stats || here === undefined) return [];
  return [
    ['Height here', formatHeight(here, unit)],
    ['Climbed', `↑ ${formatHeight(stats.gain, unit)}`],
    ['Descended', `↓ ${formatHeight(stats.loss, unit)}`],
  ];
}
