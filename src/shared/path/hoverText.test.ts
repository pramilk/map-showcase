import { describe, expect, it } from 'vitest';
import { hoverText } from './hoverText';

const position = { point: { lat: 0, lon: 0 }, metres: 1609.344, seconds: 600, leg: 1 };

describe('hoverText', () => {
  it('says where on the path, how far and how long', () => {
    expect(hoverText(position, 'mi')).toEqual([
      'Between points 2 and 3',
      '1.000 mi from point 1',
      'About 10 min from point 1',
    ]);
  });

  it('leaves out time on straight lines', () => {
    expect(hoverText({ ...position, seconds: null }, 'km')).toHaveLength(2);
  });
});
