import { describe, expect, it } from 'vitest';
import { decodeReachView, EMPTY_REACH, encodeReachView } from './reachViewState';

describe('travel time view in the address', () => {
  it('keeps the place, time, ways of travelling, units and map', () => {
    const fragment = 'from=47.60000,-122.30000&t=20&by=walk,drive&u=km&base=none&map=11.00/47.60000/-122.30000';
    expect(encodeReachView(decodeReachView(`#${fragment}`))).toBe(fragment);
  });

  it('falls back to the defaults', () => {
    expect(encodeReachView(EMPTY_REACH)).toBe('');
    expect(decodeReachView('t=999&by=fly,walk,walk&from=x')).toMatchObject({
      minutes: 15,
      modes: ['walk'],
      origin: null,
    });
    expect(decodeReachView('by=drive,bike').modes).toEqual(['bike', 'drive']);
  });
});
