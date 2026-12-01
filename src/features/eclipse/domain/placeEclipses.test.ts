import { describe, expect, it } from 'vitest';
import { eclipseIdAt } from './placeEclipses';

describe('eclipseIdAt', () => {
  it('finds the eclipse a moment belongs to, even a day off the greatest eclipse of the whole Earth', () => {
    expect(eclipseIdAt('solar', Date.parse('2026-08-12T17:46:00Z'))).toBe('2026-08-12');
    expect(eclipseIdAt('solar', Date.parse('2026-08-13T01:00:00Z'))).toBe('2026-08-12');
    expect(eclipseIdAt('lunar', Date.parse('2026-03-03T11:33:00Z'))).toBe('2026-03-03');
  });

  it('finds nothing where no eclipse is near', () => {
    expect(eclipseIdAt('solar', Date.parse('2026-06-01T00:00:00Z'))).toBeNull();
  });
});
