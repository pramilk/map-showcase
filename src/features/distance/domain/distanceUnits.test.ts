import { describe, expect, it } from 'vitest';
import { formatBearing, formatDistance, isDistanceUnit } from './distanceUnits';

describe('distance units', () => {
  it('formats with precision that suits the size', () => {
    expect(formatDistance(1609.344, 'mi')).toBe('1.000 mi');
    expect(formatDistance(123_456, 'km')).toBe('123.46 km');
    expect(formatDistance(1_852_000, 'nmi')).toBe('1,000.0 nmi');
  });

  it('formats bearings', () => {
    expect(formatBearing(90)).toBe('90.0° E');
    expect(formatBearing(Number.NaN)).toBe('no bearing');
  });

  it('recognizes units', () => {
    expect(isDistanceUnit('km')).toBe(true);
    expect(isDistanceUnit('toString')).toBe(false);
  });
});
