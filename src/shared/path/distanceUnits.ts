import { compassPoint } from '../geo/angles';

export const DISTANCE_UNITS = {
  mi: { label: 'Miles', metres: 1609.344, scale: 'imperial' },
  km: { label: 'Kilometres', metres: 1000, scale: 'metric' },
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

/** A speed as people say it: "5.1 km/h" or "3.2 mph", to one decimal, dropped when it is whole. */
export function formatSpeed(kmh: number, unit: DistanceUnit): string {
  const value = unit === 'mi' ? (kmh * 1000) / DISTANCE_UNITS.mi.metres : kmh;
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} ${unit === 'mi' ? 'mph' : 'km/h'}`;
}

export function formatBearing(bearing: number): string {
  return Number.isFinite(bearing) ? `${bearing.toFixed(1)}° ${compassPoint(bearing)}` : 'no bearing';
}
