import { describe, expect, it } from 'vitest';
import type { Feature } from '../../../shared/geodata/geoGeometry';
import { geoOverlay } from './geoOverlay';

describe('geoOverlay', () => {
  it('numbers every part by its feature, and marks the selected one', () => {
    const features: Feature[] = [
      { type: 'Feature', properties: null, geometry: null },
      {
        type: 'Feature',
        properties: null,
        geometry: {
          type: 'GeometryCollection',
          geometries: [
            { type: 'Point', coordinates: [1, 2] },
            {
              type: 'LineString',
              coordinates: [
                [1, 2],
                [3, 4],
              ],
            },
          ],
        },
      },
    ];
    expect(geoOverlay(features, 1).data.features.map((part) => part.properties)).toEqual([
      { index: 1, selected: true },
      { index: 1, selected: true },
    ]);
  });
});
