import { describe, expect, it } from 'vitest';
import { DEFAULT_BASEMAP } from '../../../shared/map/basemaps';
import { decodeDeliveryView, EMPTY_VIEW, encodeDeliveryView } from './deliveryViewState';

describe('delivery view in the address', () => {
  it('keeps the run, units and map', () => {
    const fragment =
      'from=47.60000,-122.30000&stops=47.61000,-122.31000,p&u=km&base=none&map=11.00/47.60000/-122.30000';
    expect(encodeDeliveryView(decodeDeliveryView(`#${fragment}`))).toBe(fragment);
  });

  it('starts empty with the default map', () => {
    expect(EMPTY_VIEW.basemap).toBe(DEFAULT_BASEMAP);
    expect(encodeDeliveryView(EMPTY_VIEW)).toBe('');
  });
});
