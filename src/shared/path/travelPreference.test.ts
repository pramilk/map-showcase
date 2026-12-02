import { describe, expect, it } from 'vitest';
import { readTravelChoice, saveTravelChoice } from './travelPreference';

const blocked = () => {
  throw new Error('blocked');
};

describe('travel preference', () => {
  it('keeps a choice for each tool, and ignores anything that is not a choice', () => {
    const store = new Map<string, string>();
    const storage = () => ({
      getItem: (name: string) => store.get(name) ?? null,
      setItem: (name: string, value: string) => store.set(name, value),
    });
    saveTravelChoice('distance', 'bike', storage);
    expect(readTravelChoice('distance', storage)).toBe('bike');
    expect(readTravelChoice('elevation', storage)).toBeNull();
    store.set('travel-choice:elevation', 'teleport');
    expect(readTravelChoice('elevation', storage)).toBeNull();
  });

  it('tolerates blocked storage', () => {
    expect(readTravelChoice('distance', blocked)).toBeNull();
    expect(() => saveTravelChoice('distance', 'walk', blocked)).not.toThrow();
  });
});
