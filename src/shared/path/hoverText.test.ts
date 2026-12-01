import { describe, expect, it } from 'vitest';
import { hoverText } from './hoverText';

const position = { point: { lat: 0, lon: 0 }, metres: 1609.344, seconds: 600, leg: 1 };

describe('hoverText', () => {
  it('says where on the path, how far and how long', () => {
    expect(hoverText(position, 'mi')).toEqual({
      title: 'Between points 2 and 3',
      rows: [
        ['From point 1', '1.000 mi'],
        ['Time', '10 min'],
      ],
    });
  });

  it('leaves out time on straight lines', () => {
    expect(hoverText({ ...position, seconds: null }, 'km').rows).toHaveLength(1);
  });
});
