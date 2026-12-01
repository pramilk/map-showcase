import { DISTANCE_UNITS, type DistanceUnit } from './distanceUnits';

/** "12.4 sq mi": the ground an area covers, in the chosen units. */
export function formatArea(squareMetres: number, unit: DistanceUnit): string {
  const value = squareMetres / DISTANCE_UNITS[unit].metres ** 2;
  const digits = value < 10 ? 2 : value < 100 ? 1 : 0;
  const number = value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${number} sq ${unit}`;
}
