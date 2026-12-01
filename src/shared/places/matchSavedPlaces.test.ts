import { describe, expect, it } from 'vitest';
import { matchSavedPlaces } from './matchSavedPlaces';

const place = (name: string) => ({ id: name, name, point: { lat: 47.6, lon: -122.3 } });
const ADDRESS = '400 BROAD ST, SEATTLE, WA, 98109';
const saved = [place(ADDRESS), place('Bakery'), place('47.60000,-122.30000')];
const found = (typed: string) => matchSavedPlaces(saved, typed).map(({ name }) => name);

describe('matchSavedPlaces', () => {
  it('finds a saved address by any of its words as they are typed', () => {
    expect(found('400 bro')).toEqual([ADDRESS]);
    expect(found('seattle, broad')).toEqual([ADDRESS]);
    expect(found('40')).toEqual([ADDRESS]);
    expect(found('bak')).toEqual(['Bakery']);
    expect(found('road')).toEqual([]);
    expect(found('b')).toEqual([]);
  });

  it('offers nothing while a position is typed', () => {
    for (const typed of ['47.6', '47.6, -12', '47, -122', '-122', '47.6 -122.3 Bakery']) {
      expect(found(typed)).toEqual([]);
    }
  });
});
