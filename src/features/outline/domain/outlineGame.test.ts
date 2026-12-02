import { describe, expect, it } from 'vitest';
import {
  askedAt,
  bestRun,
  CHOICES,
  isRight,
  newRound,
  type Place,
  placesOf,
  plain,
  type RawShape,
  ROUND_LENGTH,
  scoreOf,
  seeded,
  verdict,
} from './outlineGame';

/** A square of the given size in degrees, at the equator. */
const square = (id: string, name: string, size: number, lon = 0): RawShape => ({
  id,
  name,
  polygons: [[[lon, 0, lon, size, lon + size, size, lon + size, 0, lon, 0]]],
});

const shapes: RawShape[] = [
  square('a', 'Dem. Rep. Congo', 20),
  square('b', 'United States of America', 18, 30),
  square('c', 'Taiwan', 1, 60),
  square('d', 'France', 12, 70),
  square('e', 'Malta', 2, 90),
  square('f', 'Antarctica', 40, 100),
];

describe('placesOf', () => {
  it('writes names out, measures each place and leaves out those whose status is disputed', () => {
    const places = placesOf('countries', shapes);
    expect(places.map((place) => place.name)).toEqual([
      'Democratic Republic of the Congo',
      'United States',
      'France',
      'Malta',
    ]);
    expect(places.every((place) => place.area > 0)).toBe(true);
    // States are all kept, whatever they are called.
    expect(placesOf('states', shapes)).toHaveLength(6);
  });
});

describe('askedAt', () => {
  const places = placesOf('countries', shapes);

  it('asks about the biggest places at the easier levels, and about all of them at the hardest', () => {
    const easy = askedAt(places, 'countries', 'easy');
    expect(easy[0]?.name).toBe('Democratic Republic of the Congo');
    // Few enough places that the easy level takes them all; with more than the reach, it takes the biggest.
    const many = Array.from(
      { length: 200 },
      (_, i): Place => ({ ...(places[0] as Place), id: String(i), area: 200 - i }),
    );
    expect(askedAt(many, 'countries', 'easy')).toHaveLength(50);
    expect(askedAt(many, 'countries', 'medium')).toHaveLength(110);
    expect(askedAt(many, 'countries', 'hard')).toHaveLength(200);
    expect(askedAt(many, 'countries', 'easy')[0]?.area).toBe(200);
  });
});

describe('newRound', () => {
  const places = Array.from(
    { length: 30 },
    (_, i): Place => ({ id: `p${i}`, name: `Place ${i}`, polygons: [], area: i }),
  );

  it('is the same round from the same seed, and a different one from another', () => {
    const one = newRound(places, places, seeded(7));
    expect(one.map((q) => q.place.id)).toEqual(newRound(places, places, seeded(7)).map((q) => q.place.id));
    expect(one.map((q) => q.place.id)).not.toEqual(newRound(places, places, seeded(8)).map((q) => q.place.id));
  });

  it('asks ten different places, each with the right name among four different ones', () => {
    const round = newRound(places, places, seeded(3));
    expect(round).toHaveLength(ROUND_LENGTH);
    expect(new Set(round.map((q) => q.place.id)).size).toBe(ROUND_LENGTH);
    for (const { place, choices } of round) {
      expect(choices).toHaveLength(CHOICES);
      expect(new Set(choices).size).toBe(CHOICES);
      expect(choices).toContain(place.name);
    }
  });

  it('asks fewer when there are fewer places', () => {
    expect(newRound(places.slice(0, 5), places, seeded(1))).toHaveLength(5);
  });
});

describe('isRight', () => {
  const congo = { name: 'Democratic Republic of the Congo' };

  it('accepts other spellings and the names people use', () => {
    expect(isRight('  UNITED   states ', { name: 'United States' })).toBe(true);
    expect(isRight('USA', { name: 'United States' })).toBe(true);
    expect(isRight('the Netherlands', { name: 'Netherlands' })).toBe(true);
    expect(isRight('Cote d’Ivoire', { name: 'Côte d’Ivoire' })).toBe(true);
    expect(isRight('Ivory Coast', { name: 'Côte d’Ivoire' })).toBe(true);
    expect(isRight('DR Congo', congo)).toBe(true);
    expect(isRight('Burma', { name: 'Myanmar' })).toBe(true);
    expect(isRight('Czech Republic', { name: 'Czechia' })).toBe(true);
  });

  it('does not accept the wrong place, or nothing, or half a name', () => {
    expect(isRight('Congo', congo)).toBe(false);
    expect(isRight('Niger', { name: 'Nigeria' })).toBe(false);
    expect(isRight('', { name: 'Peru' })).toBe(false);
    expect(isRight('   ', { name: 'Peru' })).toBe(false);
    expect(isRight('New', { name: 'New Zealand' })).toBe(false);
  });

  it('compares names plainly', () => {
    expect(plain('  The São   Tomé ')).toBe('sao tome');
  });
});

describe('scores', () => {
  const answers = [true, true, false, true, true, true, false].map((right) => ({ given: right ? 'x' : null, right }));

  it('counts the right answers and the longest run', () => {
    expect(scoreOf(answers)).toBe(5);
    expect(bestRun(answers)).toBe(3);
    expect(bestRun([])).toBe(0);
  });

  it('says something fitting', () => {
    expect(verdict(10, 10)).toMatch(/perfect/);
    expect(verdict(8, 10)).toMatch(/Very good/);
    expect(verdict(5, 10)).toMatch(/fair/);
    expect(verdict(1, 10)).toMatch(/hard/);
    expect(verdict(0, 0)).toMatch(/hard/);
  });
});
