import { describe, expect, it } from 'vitest';
import { GeoPath } from './GeoPath';
import { choiceFits, choiceLabel, isTravelChoice } from './travelChoice';

// About 111 km apart.
const far = new GeoPath([
  { lat: 0, lon: 0 },
  { lat: 0, lon: 1 },
]);

describe('travel choice', () => {
  it('offers road modes only within their range', () => {
    expect(['line', 'walk', 'bike', 'drive'].map((c) => choiceFits(c as 'line', far))).toEqual([
      true,
      false,
      false,
      true,
    ]);
    expect(choiceFits('walk', new GeoPath())).toBe(true);
  });

  it('names and recognizes choices', () => {
    expect(choiceLabel('line')).toBe('Straight');
    expect(choiceLabel('drive')).toBe('Drive');
    expect(isTravelChoice('bike')).toBe(true);
    expect(isTravelChoice('fly')).toBe(false);
  });
});
