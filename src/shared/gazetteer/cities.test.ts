import { describe, expect, it } from 'vitest';
import { CITIES, findCity, guessZone, nearestCity, resolvePlace } from './cities';

describe('cities', () => {
  it('finds a city by name, with or without its country and accents', () => {
    expect(findCity('madrid')?.label).toBe('Madrid, Spain');
    expect(findCity('Madrid, Spain')?.name).toBe('Madrid');
    expect(findCity('NYC')?.name).toBe('New York');
    expect(findCity('Atlantis')).toBeNull();
    expect(findCity(' ')).toBeNull();
  });

  it('reads a city or coordinates as a place', () => {
    expect(resolvePlace('London')?.name).toContain('London');
    expect(resolvePlace('40, -3.5')).toEqual({ lat: 40, lon: -3.5, name: '40.00000,-3.50000' });
    expect(resolvePlace('somewhere')).toBeNull();
  });

  it('names the nearest listed city', () => {
    expect(nearestCity({ lat: 51.5, lon: -0.1 })?.city.name).toBe('London');
  });

  it('guesses a time zone from the nearest city, or the longitude', () => {
    expect(guessZone({ lat: 51.4, lon: -0.2 })).toBe('Europe/London');
    expect(guessZone({ lat: -45, lon: -130 })).toBe('Etc/GMT+9');
  });

  it('has a valid position and time zone for every city', () => {
    for (const { label, lat, lon, zone } of CITIES) {
      expect(Math.abs(lat) <= 90 && Math.abs(lon) <= 180, label).toBe(true);
      expect(() => new Intl.DateTimeFormat('en-US', { timeZone: zone }), label).not.toThrow();
    }
  });
});
