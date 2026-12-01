import { describe, expect, it } from 'vitest';
import { parseInitialView } from './initialView';

describe('parseInitialView', () => {
  it('reads "lon,lat"', () => {
    expect(parseInitialView('-122.332,47.606')).toEqual({ lat: 47.606, lon: -122.332 });
  });

  it.each([null, undefined, '', '-122.3,', 'a,b', '1,2,3', '200,10', '10,89'])('ignores %j', (content) => {
    expect(parseInitialView(content)).toBeNull();
  });
});
