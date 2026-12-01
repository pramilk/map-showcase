import { describe, expect, it } from 'vitest';
import { parseStopList } from './parseStopList';

describe('parseStopList', () => {
  it('reads coordinates with optional names, in several layouts', () => {
    const { places, unread } = parseStopList(
      '47.6, -122.3, Corner bakery, back door\r\n\n47.7\t-122.4\n47.8 -122.5 Depot',
    );
    expect(places).toEqual([
      { point: { lat: 47.6, lon: -122.3 }, name: 'Corner bakery, back door' },
      { point: { lat: 47.7, lon: -122.4 } },
      { point: { lat: 47.8, lon: -122.5 }, name: 'Depot' },
    ]);
    expect(unread).toEqual([]);
  });

  it('returns the lines it cannot read', () => {
    const { places, unread } = parseStopList('1600 Main Street\n95, 10');
    expect(places).toEqual([]);
    expect(unread).toEqual(['1600 Main Street', '95, 10']);
  });
});
