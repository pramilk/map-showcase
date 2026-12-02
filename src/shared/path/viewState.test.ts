import { describe, expect, it } from 'vitest';
import { DEFAULT_VIEW_STATE, decodeViewState, encodeViewState } from './viewState';

describe('view state', () => {
  it('round-trips points, map style and camera through the fragment', () => {
    const fragment = 'p=47.60620,-122.33210;45.51520,-122.67840&base=none&map=9.50/46.50000/-122.50000';
    expect(encodeViewState(decodeViewState(`#${fragment}`))).toBe(fragment);
  });

  it('starts a fresh page with the remembered way of travelling, but a link keeps its own', () => {
    expect(decodeViewState('', 'drive', 'bright', 'walk').mode).toBe('walk');
    expect(decodeViewState('#map=9.50/46.50000/-122.50000', 'drive', 'bright', 'bike').mode).toBe('bike');
    // Points with no way of travelling were shared in the default one.
    expect(decodeViewState('#p=47.60620,-122.33210', 'drive', 'bright', 'walk').mode).toBe('drive');
    expect(decodeViewState('#p=47.60620,-122.33210&mode=line', 'drive', 'bright', 'walk').mode).toBe('line');
    expect(decodeViewState('', 'drive', 'bright', null).mode).toBe('drive');
    // A remembered choice that differs from the default is written in the address, so a link shows it.
    expect(encodeViewState(decodeViewState('', 'drive', 'bright', 'walk'), 'drive')).toBe('mode=walk');
  });

  it('keeps a travel mode only when it differs from the tool’s default', () => {
    expect(decodeViewState('', 'walk').mode).toBe('walk');
    expect(encodeViewState(decodeViewState('#mode=bike', 'walk'), 'walk')).toBe('mode=bike');
    expect(encodeViewState(decodeViewState('#mode=walk', 'walk'), 'walk')).toBe('');
    expect(decodeViewState('#mode=fly').mode).toBe('line');
  });

  it('writes nothing for the default state', () => {
    expect(encodeViewState(DEFAULT_VIEW_STATE)).toBe('');
  });

  it('ignores invalid values', () => {
    const state = decodeViewState('#p=999,0;nonsense;1,2&base=x&map=nowhere');
    expect(state.route.points).toEqual([{ lat: 1, lon: 2 }]);
    expect(state.basemap).toBe('bright');
    expect(state.camera).toBeNull();
  });
});
