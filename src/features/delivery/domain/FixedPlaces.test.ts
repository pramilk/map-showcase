import { describe, expect, it } from 'vitest';
import { FixedPlaces } from './FixedPlaces';

describe('FixedPlaces', () => {
  it('puts numbered stops in their places and the rest around them', () => {
    const places = new FixedPlaces([{}, { place: 1 }, {}, { place: 3 }]);
    expect(places.free).toEqual([0, 2]);
    expect(places.fill([2, 0])).toEqual([1, 2, 3, 0]);
  });

  it('gives a clash or a number past the end the nearest free place', () => {
    expect(new FixedPlaces([{ place: 1 }, { place: 1 }, {}]).fill([2])).toEqual([0, 1, 2]);
    expect(new FixedPlaces([{ place: 9 }, {}]).fill([1])).toEqual([1, 0]);
  });
});
