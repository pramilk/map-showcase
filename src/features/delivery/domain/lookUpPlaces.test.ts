import { describe, expect, it, vi } from 'vitest';
import { lookUpPlaces } from './lookUpPlaces';

describe('lookUpPlaces', () => {
  it('takes coordinates as they are and looks up the rest', async () => {
    const search = vi.fn(async (address: string) =>
      address.startsWith('1 ') ? [{ address: '1 MAIN ST', lat: 3, lon: 4 }] : [],
    );
    const result = await lookUpPlaces('47.6, -122.3, Depot\n1 Main St\n\nnowhere', { search });
    expect(result).toEqual({
      places: [
        { point: { lat: 47.6, lon: -122.3 }, name: 'Depot' },
        { point: { lat: 3, lon: 4 }, name: '1 MAIN ST' },
      ],
      notFound: ['nowhere'],
    });
    expect(search).toHaveBeenCalledTimes(2);
  });

  it('stops looking up after as many lines as a run holds', async () => {
    const search = vi.fn(async () => []);
    const { notFound } = await lookUpPlaces(Array.from({ length: 60 }, (_, i) => `a ${i}`).join('\n'), { search });
    expect(search).toHaveBeenCalledTimes(50);
    expect(notFound).toHaveLength(60);
  });
});
