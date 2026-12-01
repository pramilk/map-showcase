import type { DistanceUnit } from '../../../shared/path/distanceUnits';

const FEET_PER_METRE = 3.28084;

/** Heights in metres go with kilometres; feet with miles and, as in aviation, with nautical miles. */
export function formatHeight(metres: number, unit: DistanceUnit): string {
  const metric = unit === 'km';
  const value = Math.round(metric ? metres : metres * FEET_PER_METRE);
  return `${value.toLocaleString('en-US')} ${metric ? 'm' : 'ft'}`;
}
