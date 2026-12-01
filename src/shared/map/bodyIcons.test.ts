import { describe, expect, it } from 'vitest';
import { bodyOf, moonIcon, SUN_ICON } from './bodyIcons';

describe('bodyIcons', () => {
  it('names the moon by its phase, in steps, wrapping round a whole turn', () => {
    expect(moonIcon(0)).toBe('body-moon-0');
    expect(moonIcon(180)).toBe('body-moon-12');
    expect(moonIcon(355)).toBe('body-moon-0');
    expect(moonIcon(352)).toBe('body-moon-23');
    expect(moonIcon(-90)).toBe('body-moon-18');
    expect(moonIcon(97)).toBe('body-moon-6');
  });

  it('reads an icon id back as the sun or the moon at a phase, and nothing else', () => {
    expect(bodyOf(SUN_ICON)).toEqual({ kind: 'sun' });
    expect(bodyOf('body-moon-6')).toEqual({ kind: 'moon', phaseAngle: 90 });
    expect(bodyOf('body-moon-24')).toBeNull();
    expect(bodyOf('body-moon-x')).toBeNull();
    expect(bodyOf('badge-3')).toBeNull();
  });
});
