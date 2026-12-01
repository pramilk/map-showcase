import { describe, expect, it } from 'vitest';
import { GEO_EXAMPLES } from '../../../shared/geodata/geoExamples';
import { decodeGeoView, EMPTY_GEO, encodeGeoView, MAX_LINKED_LENGTH } from './geoViewState';

describe('geoViewState', () => {
  it('keeps short data and the choices in the address', () => {
    const view = {
      ...EMPTY_GEO,
      text: 'POINT (1 2)\n& more=#',
      format: 'wkt' as const,
      fixes: { swap: true, repair: true, decimals: 5 },
      output: 'kml' as const,
      unit: 'km' as const,
    };
    expect(decodeGeoView(`#${encodeGeoView(view)}`)).toEqual(view);
  });

  it('names an example instead of writing it out', () => {
    const example = GEO_EXAMPLES[0];
    if (!example) throw new Error('no examples');
    expect(encodeGeoView({ ...EMPTY_GEO, text: example.text })).toBe(`ex=${example.id}`);
    expect(decodeGeoView(`ex=${example.id}`).text).toBe(example.text);
  });

  it('leaves long data out, and ignores nonsense', () => {
    expect(encodeGeoView({ ...EMPTY_GEO, text: 'x'.repeat(MAX_LINKED_LENGTH + 1) })).toBe('');
    expect(decodeGeoView('fmt=zip&dec=99&out=pdf&u=nmi&ex=none')).toEqual(EMPTY_GEO);
  });
});
