import { describe, expect, it } from 'vitest';
import { compassPoint, normalizeBearing, wrapLongitude } from './angles';

describe('angles', () => {
  it('normalizes bearings into 0..360', () => {
    expect(normalizeBearing(-90)).toBe(270);
    expect(normalizeBearing(720)).toBe(0);
  });

  it('names compass points', () => {
    expect(compassPoint(0)).toBe('N');
    expect(compassPoint(359)).toBe('N');
    expect(compassPoint(225)).toBe('SW');
  });

  it('wraps longitudes', () => {
    expect(wrapLongitude(190)).toBe(-170);
    expect(wrapLongitude(-190)).toBe(170);
    expect(wrapLongitude(180)).toBe(180);
  });
});
