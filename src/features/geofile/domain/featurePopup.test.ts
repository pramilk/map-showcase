import { describe, expect, it } from 'vitest';
import { featurePopup } from './featurePopup';

describe('featurePopup', () => {
  it('gives the name once, the position and the properties', () => {
    const popup = featurePopup(
      {
        type: 'Feature',
        properties: { name: 'Petra', country: 'Jordan', note: 'x'.repeat(200) },
        geometry: { type: 'Point', coordinates: [35.44, 30.33] },
      },
      0,
      'mi',
    );
    expect(popup.title).toBe('Petra');
    expect(popup.rows.map(([label]) => label)).toEqual(['Position', 'country', 'note']);
    expect(popup.rows[0]?.[1]).toBe('30.33000, 35.44000');
    expect(popup.rows[2]?.[1]).toHaveLength(80);
  });

  it('says how many properties are left over', () => {
    const properties = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`k${i}`, i]));
    const popup = featurePopup({ type: 'Feature', properties, geometry: null }, 0, 'mi');
    expect(popup.rows.at(-1)).toEqual(['More', '3 in the list']);
  });
});
