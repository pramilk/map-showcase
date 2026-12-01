import { describe, expect, it } from 'vitest';
import { parseLatLon } from './parseLatLon';

describe('parseLatLon', () => {
  it('reads comma or space separated pairs', () => {
    expect(parseLatLon('47.6, -122.3')).toEqual({ lat: 47.6, lon: -122.3 });
    expect(parseLatLon(' 0 0 ')).toEqual({ lat: 0, lon: 0 });
  });

  it.each(['', '47.6', 'a, b', '91, 0', '0, 181', '1,2,3'])('rejects %j', (text) => {
    expect(parseLatLon(text)).toBeNull();
  });
});
