import { describe, expect, it } from 'vitest';
import { badgeLabel } from '../../../shared/map/numberBadge';
import { antipodeOverlay } from './antipodeOverlay';

describe('antipodeOverlay', () => {
  it('pins both places with images the map can draw', () => {
    const { features } = antipodeOverlay({ lat: 1, lon: 2 }, { lat: -1, lon: -178 }, []).data;
    expect(features.map((feature) => badgeLabel(feature.properties?.['badge'] as string))).toEqual(['1', '2']);
  });
});
