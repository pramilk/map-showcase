import { describe, expect, it } from 'vitest';
import { WORLD_COUNTRIES } from '../../../shared/world/worldCountries110m';
import { antipodeOf, describeSide } from './antipode';

describe('antipode', () => {
  it('is the opposite latitude, half way round', () => {
    expect(antipodeOf({ lat: 40, lon: -3 })).toEqual({ lat: -40, lon: 177 });
    expect(antipodeOf({ lat: 0, lon: 10 })).toEqual({ lat: 0, lon: -170 });
  });

  it('says what is on each side', () => {
    const madrid = { lat: 40.42, lon: -3.7 };
    expect(describeSide(madrid, WORLD_COUNTRIES).country).toBe('Spain');
    expect(describeSide(antipodeOf(madrid), WORLD_COUNTRIES).country).toBe('New Zealand');
    const farFromLand = describeSide({ lat: -30, lon: -140 }, WORLD_COUNTRIES);
    expect(farFromLand.ocean).toBe('Pacific Ocean');
    expect(farFromLand.land?.metres).toBeGreaterThan(500_000);
  });
});
