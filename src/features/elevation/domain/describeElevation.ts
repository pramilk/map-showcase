import type { DistanceUnit } from '../../../shared/path/distanceUnits';
import type { ProfilePoint } from '../hooks/useElevationProfile';
import { formatHeight } from './formatHeight';
import { profileStats } from './profileStats';

/** Height at a distance along the profile, and the climbing and descending up to there. */
export function describeElevation(profile: readonly ProfilePoint[], metres: number, unit: DistanceUnit): string[] {
  const passed = profile.filter((point) => point.metres <= metres + 1e-6);
  const heights = (passed.length > 0 ? passed : profile.slice(0, 1)).map((point) => point.elevation);
  const stats = profileStats(heights);
  const here = heights.at(-1);
  if (!stats || here === undefined) return [];
  return [
    `Height ${formatHeight(here, unit)}`,
    `Climbed ${formatHeight(stats.gain, unit)}, descended ${formatHeight(stats.loss, unit)}`,
  ];
}
