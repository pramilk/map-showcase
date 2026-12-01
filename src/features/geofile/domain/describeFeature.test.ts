import { describe, expect, it } from 'vitest';
import { describeKinds, featureName, featureSize, shapeKind } from './describeFeature';

describe('describeFeature', () => {
  it('names a feature by its name, id or number', () => {
    const geometry = null;
    expect(featureName({ type: 'Feature', geometry, properties: { name: 'Depot' } }, 0)).toBe('Depot');
    expect(featureName({ type: 'Feature', id: 7, geometry, properties: null }, 0)).toBe('7');
    expect(featureName({ type: 'Feature', geometry, properties: {} }, 2)).toBe('Feature 3');
  });

  it('says what a shape is and how big', () => {
    const line = {
      type: 'Feature' as const,
      properties: null,
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [0, 0],
          [0, 1],
        ],
      },
    };
    expect(shapeKind(line)).toBe('line');
    expect(featureSize(line, 'km')).toMatch(/^111\.\d+ km$/);
    const point = { ...line, geometry: { type: 'Point' as const, coordinates: [0, 0] } };
    expect(featureSize(point, 'km')).toBe('');
    expect(featureSize({ ...line, geometry: null }, 'km')).toBe('no shape');
  });

  it('counts kinds, putting single and multiple shapes together', () => {
    expect(describeKinds({ Point: 6, MultiPoint: 1, Polygon: 1 })).toBe('7 points, 1 area');
  });
});
