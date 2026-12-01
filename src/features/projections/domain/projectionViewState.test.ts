import { describe, expect, it } from 'vitest';
import { decodeProjectionView, EMPTY_PROJECTION, encodeProjectionView } from './projectionViewState';

describe('projectionViewState', () => {
  it('keeps the projections, the centre and the layers', () => {
    const fragment = 'p=orthographic&vs=mercator&c=-100,40&tissot=1&grid=0';
    expect(encodeProjectionView(decodeProjectionView(`#${fragment}`))).toBe(fragment);
  });

  it('ignores unknown names and impossible centres', () => {
    expect(decodeProjectionView('p=flat&vs=round&c=999,x')).toEqual(EMPTY_PROJECTION);
    expect(encodeProjectionView(EMPTY_PROJECTION)).toBe('');
  });
});
