import { describe, expect, it } from 'vitest';
import { CHOROPLETH_EXAMPLE } from './choropleth';
import { decodeChoroplethView, EMPTY_CHOROPLETH, encodeChoroplethView } from './choroplethViewState';

describe('choroplethViewState', () => {
  it('keeps short data and the choices in the address', () => {
    const view = {
      ...EMPTY_CHOROPLETH,
      text: 'country,value\nChina,1',
      method: 'jenks' as const,
      classes: 7,
      reverse: true,
      projection: 'robinson',
      title: 'People & places',
    };
    expect(decodeChoroplethView(`#${encodeChoroplethView(view)}`)).toEqual(view);
  });

  it('names the example, leaves long data out and ignores nonsense', () => {
    expect(encodeChoroplethView({ ...EMPTY_CHOROPLETH, text: CHOROPLETH_EXAMPLE })).toBe('ex=1');
    expect(encodeChoroplethView({ ...EMPTY_CHOROPLETH, text: 'x'.repeat(3000) })).toBe('');
    expect(decodeChoroplethView('by=magic&n=99&pal=none&proj=flat')).toEqual(EMPTY_CHOROPLETH);
  });
});
