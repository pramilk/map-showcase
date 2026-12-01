import { describe, expect, it } from 'vitest';
import { analyzeGeo, type GeoRequest } from './analyzeGeo';

const request: GeoRequest = {
  text: 'POINT (-122.3422 47.6097)',
  format: 'auto',
  fixes: { swap: false, repair: false, decimals: null },
  output: 'geojson',
};

describe('analyzeGeo', () => {
  it('reads, counts and converts the input', () => {
    const result = analyzeGeo(request);
    if (!result.ok) throw new Error(result.error);
    expect(result.value.format).toBe('wkt');
    expect(result.value.summary.featureCount).toBe(1);
    expect(result.value.written.text).toContain('-122.3422');
    expect(result.value.remaining).toBeNull();
  });

  it('applies the fixes to what is drawn and written', () => {
    const result = analyzeGeo({ ...request, fixes: { swap: true, repair: false, decimals: 1 } });
    if (!result.ok) throw new Error(result.error);
    expect(result.value.collection.features[0]?.geometry).toEqual({ type: 'Point', coordinates: [47.6, -122.3] });
    // Swapped, the latitude is off the globe.
    expect(result.value.remaining?.length).toBeGreaterThan(0);
  });

  it('says why unreadable input cannot be read', () => {
    expect(analyzeGeo({ ...request, text: 'hello there' })).toMatchObject({ ok: false });
  });
});
