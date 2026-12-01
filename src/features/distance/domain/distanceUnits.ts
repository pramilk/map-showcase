import { compassPoint } from '../../../shared/geo/angles';

export const DISTANCE_UNITS = {
  mi: { label: 'Miles', metres: 1609.344, scale: 'imperial' },
  km: { label: 'Kilometres', metres: 1000, scale: 'metric' },
  nmi: { label: 'Nautical miles', metres: 1852, scale: 'nautical' },
} as const;

export type DistanceUnit = keyof typeof DISTANCE_UNITS;

export const DEFAULT_UNIT: DistanceUnit = 'mi';

export const isDistanceUnit = (value: unknown): value is DistanceUnit =>
  typeof value === 'string' && Object.hasOwn(DISTANCE_UNITS, value);

export function formatDistance(metres: number, unit: DistanceUnit): string {
  const value = metres / DISTANCE_UNITS[unit].metres;
  const digits = value < 10 ? 3 : value < 1000 ? 2 : 1;
  const text = value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${text} ${unit}`;
}

export function formatBearing(bearing: number): string {
  return Number.isFinite(bearing) ? `${bearing.toFixed(1)}° ${compassPoint(bearing)}` : 'no bearing';
}
