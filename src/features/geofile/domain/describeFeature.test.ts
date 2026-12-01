import { describe, expect, it } from 'vitest';
import { describeFeature, featureName } from './describeFeature';

describe('describeFeature', () => {
  it('names a feature by its name, id or number', () => {
    const geometry = null;
    expect(featureName({ type: 'Feature', geometry, properties: { name: 'Depot' } }, 0)).toBe('Depot');
    expect(featureName({ type: 'Feature', id: 7, geometry, properties: null }, 0)).toBe('7');
    expect(featureName({ type: 'Feature', geometry, properties: {} }, 2)).toBe('Feature 3');
  });

  it('gives the kind, the positions and the size in the chosen units', () => {
    const line = {
      type: 'LineString' as const,
      coordinates: [
        [0, 0],
        [0, 1],
      ],
    };
    expect(describeFeature({ type: 'Feature', geometry: line, properties: null }, 'km')).toMatch(
      /^LineString · 2 positions · 111\.\d+ km$/,
    );
    expect(describeFeature({ type: 'Feature', geometry: null, properties: null }, 'km')).toBe('No geometry');
  });
});
