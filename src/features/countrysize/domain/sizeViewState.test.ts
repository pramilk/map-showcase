import { describe, expect, it } from 'vitest';
import { decodeSizeView, EMPTY_SIZE, encodeSizeView } from './sizeViewState';

describe('sizeViewState', () => {
  it('keeps the countries, where they are and the map', () => {
    const fragment = 'c=180;304:-4,2.5&base=bright';
    expect(encodeSizeView(decodeSizeView(`#${fragment}`))).toBe(fragment);
  });

  it('drops impossible places and starts with a quiet map', () => {
    const view = decodeSizeView('c=304:0,89;<x>;180');
    expect(view.placed).toEqual([{ id: '180', centre: null }]);
    expect(view.basemap).toBe(EMPTY_SIZE.basemap);
    expect(encodeSizeView(EMPTY_SIZE)).toBe('');
  });
});
