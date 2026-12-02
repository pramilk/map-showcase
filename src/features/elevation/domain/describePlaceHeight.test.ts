import { describe, expect, it } from 'vitest';
import { describePlaceHeight } from './describePlaceHeight';

describe('describePlaceHeight', () => {
  it('gives the height in the chosen unit, and depth below the sea as such', () => {
    expect(describePlaceHeight(4392.4, 'km')).toEqual({ title: 'Elevation', rows: [['Height', '4,392 m']] });
    expect(describePlaceHeight(100, 'mi').rows).toEqual([['Height', '328 ft']]);
    expect(describePlaceHeight(-120, 'km').rows).toEqual([['Below sea level', '120 m']]);
  });
});
