import { describe, expect, it } from 'vitest';
import { decodeDisputedView, EMPTY_DISPUTED, encodeDisputedView } from './disputedViewState';

describe('disputedViewState', () => {
  it('keeps the area and the viewpoint', () => {
    expect(encodeDisputedView(decodeDisputedView('#area=crimea&view=RU'))).toBe('area=crimea&view=RU');
  });

  it('ignores nonsense', () => {
    expect(decodeDisputedView('area=<b>&view=ZZ')).toEqual(EMPTY_DISPUTED);
  });
});
